const ENV_NAME_VALID = /^[A-Z][A-Z0-9_]{1,63}$/;
const IGNORED_ENV_NAMES = new Set(['NODE_ENV', 'PWD', 'PATH', 'HOME', 'USER', 'SHELL', 'HOSTNAME']);

function safeParseJson(raw) {
  if (!raw || typeof raw !== 'string') return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function getAllDeps(pkg) {
  if (!pkg || typeof pkg !== 'object') return {};
  return {
    ...(pkg.dependencies || {}),
    ...(pkg.devDependencies || {}),
  };
}

function isViteReactPackage(pkg) {
  const deps = getAllDeps(pkg);
  return Boolean(deps.vite || (deps.react && pkg.scripts?.dev?.includes('vite')) || pkg.scripts?.build?.includes('vite'));
}

function isExpressNodePackage(pkg) {
  const deps = getAllDeps(pkg);
  return Boolean(
    deps.express || deps.fastify || deps.koa || deps.mongoose || deps['@prisma/client'] || deps.pg
  );
}

function isFastApiText(text = '') {
  return /\bfastapi\b/i.test(text);
}

function detectNodeStartCommand(pkg, dirPrefix = '') {
  const scripts = pkg?.scripts || {};
  if (scripts.start) return 'npm start';
  if (pkg?.main) return `node ${pkg.main}`;
  if (dirPrefix) return 'node server.js';
  return 'node index.js';
}

function detectPortFromCode(text = '', fallback = 5000) {
  if (!text) return fallback;
  const patterns = [
    /process\.env\.PORT\s*\|\|\s*(\d{2,5})/i,
    /process\.env\.PORT\s*\?\?\s*(\d{2,5})/i,
    /\.listen\(\s*(\d{2,5})/,
    /port["']?\s*[:=]\s*(\d{2,5})/i,
    /--port\s+(\d{2,5})/i,
  ];
  for (const regex of patterns) {
    const match = text.match(regex);
    if (match) {
      const port = Number(match[1]);
      if (port >= 80 && port <= 65535) return port;
    }
  }
  return fallback;
}

/**
 * Extracts only environment variable NAMES — never reads or returns secret values.
 */
export function extractEnvVariableNames(files = {}, stack = '') {
  const names = new Set();

  for (const [filePath, content] of Object.entries(files)) {
    if (typeof content !== 'string') continue;

    // 1. From .env.example / .env.sample / .env.template
    if (/\.env\.(example|sample|template)$/i.test(filePath)) {
      for (const line of content.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx > 0) {
          const key = trimmed.slice(0, eqIdx).trim();
          if (ENV_NAME_VALID.test(key) && !IGNORED_ENV_NAMES.has(key)) {
            names.add(key);
          }
        }
      }
    }

    // 2. From JS/TS process.env.VAR or import.meta.env.VITE_VAR
    if (/\.(js|jsx|ts|tsx|mjs|cjs)$/i.test(filePath)) {
      for (const match of content.matchAll(/process\.env\.([A-Z][A-Z0-9_]*)/g)) {
        if (ENV_NAME_VALID.test(match[1]) && !IGNORED_ENV_NAMES.has(match[1])) {
          names.add(match[1]);
        }
      }
      for (const match of content.matchAll(/import\.meta\.env\.(VITE_[A-Z0-9_]*)/g)) {
        if (ENV_NAME_VALID.test(match[1])) {
          names.add(match[1]);
        }
      }
    }

    // 3. From Python os.getenv("VAR") / os.environ.get("VAR") / os.environ["VAR"]
    if (/\.py$/i.test(filePath)) {
      for (const match of content.matchAll(/os\.(?:getenv|environ\.get)\(\s*["']([A-Z][A-Z0-9_]*)["']/g)) {
        if (ENV_NAME_VALID.test(match[1]) && !IGNORED_ENV_NAMES.has(match[1])) {
          names.add(match[1]);
        }
      }
      for (const match of content.matchAll(/os\.environ\[\s*["']([A-Z][A-Z0-9_]*)["']\s*\]/g)) {
        if (ENV_NAME_VALID.test(match[1]) && !IGNORED_ENV_NAMES.has(match[1])) {
          names.add(match[1]);
        }
      }
    }
  }

  // Provide sensible baseline variable names if nothing was explicitly read yet.
  if (names.size === 0) {
    if (stack === 'mern') {
      names.add('PORT');
      names.add('MONGODB_URI');
      names.add('JWT_SECRET');
      names.add('CLIENT_URL');
      names.add('VITE_API_URL');
    } else if (stack === 'node-express') {
      names.add('PORT');
    } else if (stack === 'react-vite') {
      names.add('VITE_API_URL');
    } else if (stack === 'python-fastapi') {
      names.add('PORT');
    }
  }

  return Array.from(names).sort();
}

function findFirstDir(files, candidates) {
  for (const dir of candidates) {
    if (files[`${dir}/package.json`]) return dir;
  }
  return null;
}

function extractScriptFlags(pkg) {
  const scripts = pkg?.scripts || {};
  return {
    build: Boolean(typeof scripts.build === 'string' && scripts.build.trim()),
    lint: Boolean(typeof scripts.lint === 'string' && scripts.lint.trim()),
    test: Boolean(typeof scripts.test === 'string' && scripts.test.trim() && !/no test specified/i.test(scripts.test)),
    start: Boolean(typeof scripts.start === 'string' && scripts.start.trim()),
  };
}

function isNodeLibraryPackage(pkg, codeText = '') {
  if (!pkg || typeof pkg !== 'object') return false;
  const scripts = pkg.scripts || {};
  const hasDeployableScript = Boolean(
    (typeof scripts.start === 'string' && scripts.start.trim()) ||
      (typeof scripts.dev === 'string' && scripts.dev.trim())
  );
  const hasServerListener = /\bcreateServer\s*\(|\.listen\s*\(/.test(codeText);
  const looksLikePackage = Boolean(pkg.name || pkg.main || pkg.exports || pkg.module || pkg.types);
  return looksLikePackage && !hasDeployableScript && !hasServerListener;
}

/**
 * Pure deterministic parser that detects the repository stack and runtime settings.
 * Easy to unit test with fixture objects instead of live GitHub API calls.
 */
export function parseRepository({ filePaths = [], files = {} }) {
  const rootPkg = safeParseJson(files['package.json']);
  const clientDir = findFirstDir(files, ['client', 'frontend']);
  const serverDir = findFirstDir(files, ['server', 'backend', 'api']);

  const clientPkg = clientDir ? safeParseJson(files[`${clientDir}/package.json`]) : null;
  const serverPkg = serverDir ? safeParseJson(files[`${serverDir}/package.json`]) : null;

  const combinedServerCode = Object.entries(files)
    .filter(([path]) => /\.(js|mjs|cjs|py)$/i.test(path))
    .map(([, content]) => content)
    .join('\n');

  // 1. MERN-style monorepo (frontend + backend folders)
  if (clientPkg && serverPkg && (isViteReactPackage(clientPkg) || getAllDeps(clientPkg).react)) {
    const serverDeps = getAllDeps(serverPkg);
    const usesMongo = Boolean(serverDeps.mongoose || serverDeps.mongodb);
    const buildCommand = clientPkg.scripts?.build
      ? `npm --prefix ${clientDir} run build`
      : `cd ${clientDir} && npm run build`;
    const startCommand = `npm --prefix ${serverDir} start`;
    const port = detectPortFromCode(combinedServerCode, 5000);
    const envVariableNames = extractEnvVariableNames(files, 'mern');

    return {
      supported: true,
      detectedStack: 'mern',
      stackLabel: 'MERN (Client + Server)',
      buildCommand,
      startCommand,
      port,
      envVariableNames,
      stackDetails: {
        clientDir,
        serverDir,
        clientBuildCmd: clientPkg.scripts?.build ? 'npm run build' : 'npx vite build',
        serverStartCmd: detectNodeStartCommand(serverPkg, serverDir),
        usesMongo,
        nodeVersion: '22',
        clientScripts: extractScriptFlags(clientPkg),
        serverScripts: extractScriptFlags(serverPkg),
      },
    };
  }

  // 2. Python / FastAPI (root or backend/api subfolder)
  const pyManifestPath = ['requirements.txt', 'pyproject.toml', 'backend/requirements.txt', 'api/requirements.txt'].find(
    (p) => typeof files[p] === 'string' && isFastApiText(files[p])
  );
  if (pyManifestPath) {
    const pyDir = pyManifestPath.includes('/') ? pyManifestPath.split('/')[0] : '';
    const prefix = pyDir ? `${pyDir}/` : '';
    const hasAppMain = filePaths.includes(`${prefix}app/main.py`) || Boolean(files[`${prefix}app/main.py`]);
    const entryModule = hasAppMain ? 'app.main:app' : 'main:app';
    const port = detectPortFromCode(combinedServerCode, 8000);
    const envVariableNames = extractEnvVariableNames(files, 'python-fastapi');

    return {
      supported: true,
      detectedStack: 'python-fastapi',
      stackLabel: 'Python / FastAPI',
      buildCommand: '',
      startCommand: `uvicorn ${entryModule} --host 0.0.0.0 --port ${port}`,
      port,
      envVariableNames,
      stackDetails: {
        appDir: pyDir || '.',
        entryModule,
        manifestFile: pyManifestPath.endsWith('pyproject.toml') ? 'pyproject.toml' : 'requirements.txt',
        pythonVersion: '3.12',
        hasTests: filePaths.some((p) => /(^|\/)tests?\//.test(p) || /test_.*\.py$/.test(p)),
      },
    };
  }

  // 3. React / Vite frontend (root or client folder)
  const vitePkg = rootPkg && isViteReactPackage(rootPkg) ? rootPkg : clientPkg && isViteReactPackage(clientPkg) ? clientPkg : null;
  if (vitePkg && !(serverPkg && isExpressNodePackage(serverPkg))) {
    const viteDir = rootPkg && isViteReactPackage(rootPkg) ? '' : clientDir;
    const buildCommand = viteDir ? `npm --prefix ${viteDir} run build` : 'npm run build';
    const envVariableNames = extractEnvVariableNames(files, 'react-vite');

    return {
      supported: true,
      detectedStack: 'react-vite',
      stackLabel: 'React + Vite',
      buildCommand,
      startCommand: 'npx serve -s dist -l 80',
      port: 80,
      envVariableNames,
      stackDetails: {
        appDir: viteDir || '.',
        outputDir: 'dist',
        nodeVersion: '22',
        scripts: extractScriptFlags(vitePkg),
      },
    };
  }

  // 4. Node.js / Express backend (root or server folder)
  const nodePkg =
    rootPkg && isExpressNodePackage(rootPkg) ? rootPkg : serverPkg && isExpressNodePackage(serverPkg) ? serverPkg : null;
  if (nodePkg) {
    const nodeDir = rootPkg && isExpressNodePackage(rootPkg) ? '' : serverDir;
    const deps = getAllDeps(nodePkg);
    const usesMongo = Boolean(deps.mongoose || deps.mongodb);
    const hasBuildScript = Boolean(nodePkg.scripts?.build);
    const startCommand = detectNodeStartCommand(nodePkg, nodeDir);
    const port = detectPortFromCode(combinedServerCode, 5000);
    const envVariableNames = extractEnvVariableNames(files, 'node-express');

    return {
      supported: true,
      detectedStack: 'node-express',
      stackLabel: 'Node.js / Express',
      // Dependency installation (npm ci --omit=dev) is not a build step; never invent one.
      buildCommand: hasBuildScript ? 'npm run build' : '',
      startCommand,
      port,
      envVariableNames,
      stackDetails: {
        appDir: nodeDir || '.',
        hasBuildScript,
        usesMongo,
        nodeVersion: '22',
        scripts: extractScriptFlags(nodePkg),
      },
    };
  }

  // 5. Distinguish Node.js library/package repos from generic unsupported stacks.
  if (rootPkg && isNodeLibraryPackage(rootPkg, combinedServerCode)) {
    return {
      supported: false,
      detectedStack: 'unsupported',
      stackLabel: 'Node.js Library / Package',
      buildCommand: '',
      startCommand: '',
      port: null,
      envVariableNames: [],
      stackDetails: null,
      error:
        'This looks like a Node.js library/package repository, not a deployable application. No start command or server port was found. Please submit an application repository.',
    };
  }

  return {
    supported: false,
    detectedStack: 'unsupported',
    stackLabel: 'Unsupported stack',
    buildCommand: '',
    startCommand: '',
    port: null,
    envVariableNames: [],
    stackDetails: null,
    error:
      'Could not detect a supported stack. DeployMate AI MVP currently supports React/Vite, Node.js/Express, MERN (client + server), and Python/FastAPI repositories.',
  };
}
