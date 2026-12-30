/**
 * Deterministic, evidence-based deployment error-log analyzer.
 * Every rule extracts the exact matching evidence lines from the redacted log.
 * Never executes commands from pasted logs and never invents root causes for unknown errors.
 */

function findEvidenceLines(lines, regex, maxLines = 4) {
  const matched = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (regex.test(trimmed)) {
      matched.push(trimmed.slice(0, 260));
      if (matched.length >= maxLines) break;
    }
  }
  return matched;
}

const ERROR_RULES = [
  {
    category: 'port_in_use',
    title: 'Port Already in Use (EADDRINUSE)',
    match: /EADDRINUSE|address already in use/i,
    confidence: 'high',
    rootCause: 'Another process is already listening on the same port your server tried to bind to.',
    explanation:
      'Only one application can listen on a given host port at a time. On macOS, port 5000 is commonly occupied by AirPlay Receiver, or an older dev server may still be running.',
    suggestedFix:
      '1. Check which process is holding the port.\n2. Stop the conflicting process OR switch PORT in your local .env (and matching frontend VITE_API_URL) to an open port like 5001.',
    correctedSnippet: '# Check what is using port 5000\nlsof -i :5000\n\n# Or switch port in server/.env\nPORT=5001',
    verificationStep: 'Restart your server and confirm it logs the new port without EADDRINUSE.',
  },
  {
    category: 'missing_node_module',
    title: 'Missing Node.js Module',
    match: /Cannot find module|ERR_MODULE_NOT_FOUND/i,
    confidence: 'high',
    rootCause: 'A required npm package or local file import could not be resolved at runtime.',
    explanation:
      'Either dependencies were not installed in the right folder, a package was missing from package.json, or a relative import path/filename casing does not match.',
    suggestedFix:
      '1. Install dependencies in the folder containing package.json.\n2. If the missing name is a package, add it to dependencies (not devDependencies if needed in production).\n3. If it starts with ./ or ../, verify exact path and uppercase/lowercase letters.',
    correctedSnippet: 'npm install\n# If a specific package is missing:\nnpm install <package-name>',
    verificationStep: 'Re-run your start command or Docker build and confirm the module resolves.',
  },
  {
    category: 'missing_npm_script',
    title: 'Missing npm Script',
    match: /Missing script:\s*["']?[^"'\n]+/i,
    confidence: 'high',
    rootCause: 'A command tried to execute an npm script that is not defined in package.json.',
    explanation:
      'CI/CD workflows, Dockerfiles, or hosting dashboards often call "npm run build", "npm run lint", or "npm test". If that key does not exist inside scripts in package.json, npm stops immediately.',
    suggestedFix:
      '1. Open package.json and check the "scripts" section.\n2. Either add the missing script OR remove/update the step in your Dockerfile or GitHub Actions workflow.',
    correctedSnippet: '{\n  "scripts": {\n    "start": "node index.js"\n  }\n}',
    verificationStep: 'Run the updated npm command locally and confirm it exits with code 0.',
  },
  {
    category: 'docker_copy_not_found',
    title: 'Docker COPY Path Not Found',
    match: /COPY failed|failed to compute cache key|lstat\s+\S+: no such file or directory|not found: stat/i,
    confidence: 'high',
    rootCause: 'Docker could not find a file or directory referenced by a COPY instruction inside the build context.',
    explanation:
      'Usually the path in Dockerfile is wrong relative to the build context, the file is excluded by .dockerignore, or the project lives inside a subfolder like client/ or server/.',
    suggestedFix:
      '1. Verify the exact build context (the final "." in docker build -t app .).\n2. Check spelling and subfolder paths in COPY instructions.\n3. Confirm .dockerignore is not accidentally ignoring the required file.',
    correctedSnippet: '# Example when building from repo root for a server/ subfolder\nCOPY server/package*.json ./\nCOPY server/ ./',
    verificationStep: 'Re-run "docker build -t test-app ." and confirm the COPY step completes.',
  },
  {
    category: 'mongodb_connection_failure',
    title: 'MongoDB Connection or Authentication Failure',
    match:
      /MongoServerSelectionError|MongooseServerSelectionError|MongoNetworkError|ECONNREFUSED.*27017|bad auth|(?:MongoServerError|MongoError)[^\n]*(?:authentication failed|bad auth|unauthorized|not authorized|\bcode["']?\s*[:=]\s*18\b)|authentication failed[^\n]*mongo|mongo[^\n]*authentication failed/i,
    confidence: 'high',
    rootCause: 'The backend could not connect to or authenticate with MongoDB.',
    explanation:
      'Either MongoDB is not running locally, the URI username/password in your server environment is incorrect, the database user lacks permissions, or MongoDB Atlas IP Access List is blocking your host. Any credentials in your log have been redacted.',
    suggestedFix:
      '1. Verify the MongoDB URI username and password in your server-side environment variables (do not paste a real URI or password into chat or code).\n2. Check database user permissions in MongoDB / Atlas (ensure readWrite access on the target database).\n3. For MongoDB Atlas, confirm Network Access / IP Access List allows your machine or hosting provider.\n4. For local dev, confirm MongoDB is running (e.g. mongod).',
    correctedSnippet: '# Check local MongoDB port\nnc -z -w 1 127.0.0.1 27017\n\n# In server/.env (update privately, never commit)\nMONGODB_URI=<your-connection-uri>',
    verificationStep: 'Restart the backend and verify it logs "Connected to MongoDB".',
  },
  {
    category: 'missing_env_var',
    title: 'Missing Environment Variable',
    match: /environment variable.*(not set|missing|required|undefined)|is not defined.*(ENV|URI|SECRET|KEY|TOKEN)|must be set in production|KeyError:\s*['"][A-Z0-9_]+['"]/i,
    confidence: 'high',
    rootCause: 'The application expected an environment variable that was not provided.',
    explanation:
      'Environment variables hold configuration and secrets outside source code. When deploying or running in Docker, every name listed in .env.example must be set in the runtime environment.',
    suggestedFix:
      '1. Compare the missing variable name against .env.example.\n2. Add it to your local .env file or hosting provider environment settings (Render/Vercel/GitHub Secrets).\n3. Restart the server or rebuild if it is a frontend VITE_* variable.',
    correctedSnippet: '# Copy template locally and fill values privately\ncp .env.example .env',
    verificationStep: 'Restart the app and confirm the missing-variable error disappears.',
  },
  {
    category: 'cors_error',
    title: 'CORS Policy Blocked Request',
    match: /blocked by CORS policy|No 'Access-Control-Allow-Origin'|Origin not allowed by CORS/i,
    confidence: 'high',
    rootCause: 'The backend rejected a browser request because the frontend origin is not in the allowed CORS list.',
    explanation:
      'Browsers block cross-origin API calls unless the backend explicitly returns an Access-Control-Allow-Origin header matching your frontend URL (protocol, domain, and port must match exactly).',
    suggestedFix:
      '1. Check the exact frontend URL in the browser address bar (no trailing slash).\n2. Set CLIENT_URL on the backend to match that exact origin.\n3. Restart the backend after updating CLIENT_URL.',
    correctedSnippet: '# Example backend .env setting\nCLIENT_URL=https://your-frontend.vercel.app',
    verificationStep: 'Reload the frontend and confirm the API request returns 200 in DevTools Network tab.',
  },
  {
    category: 'permission_denied',
    title: 'Permission Denied During Build or Execution',
    match: /EACCES|permission denied/i,
    confidence: 'medium',
    rootCause: 'The running user lacked filesystem or socket permissions needed by the command.',
    explanation:
      'This often happens with non-root Docker users writing to root-owned folders, missing executable permissions on shell scripts, or accessing /var/run/docker.sock without permissions.',
    suggestedFix:
      '1. In Dockerfiles, set directory ownership with chown or copy files using --chown.\n2. For shell scripts, grant execute permission with chmod +x.\n3. On macOS, ensure Docker Desktop is running if docker.sock permission fails.',
    correctedSnippet: '# In Dockerfile for non-root node user\nCOPY --chown=node:node . .\n\n# Or for an executable script\nchmod +x ./entrypoint.sh',
    verificationStep: 'Re-run the failing build/command and confirm no EACCES or permission denied error appears.',
  },
  {
    category: 'invalid_yaml',
    title: 'Invalid YAML Syntax (GitHub Actions / Compose)',
    match: /YAMLParseError|YAML.*error|could not find expected ':'|bad indentation|mapping values are not allowed|Invalid workflow file/i,
    confidence: 'high',
    rootCause: 'A YAML file (.github/workflows/ci-cd.yml or docker-compose.yml) has an indentation or syntax error.',
    explanation:
      'YAML is strict about indentation: always use spaces (never tabs) and align sibling keys to the exact same column.',
    suggestedFix:
      '1. Check the line number mentioned in the error.\n2. Replace any tab characters with 2 spaces.\n3. Quote strings that contain colons (": "), brackets, or special characters.',
    correctedSnippet: '# Valid 2-space YAML indentation example\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4',
    verificationStep: 'Validate the YAML file with Docker Compose config or a YAML parser before pushing.',
  },
  {
    category: 'vite_react_build_failure',
    title: 'Vite / React Production Build Failure',
    match: /Failed to resolve import|\[vite\].*error|Rollup failed to resolve|vite build.*failed|Build failed in \d+/i,
    confidence: 'high',
    rootCause: 'Vite/Rollup failed while bundling the React frontend for production.',
    explanation:
      'Production builds are stricter than dev mode: case-sensitive Linux containers catch filename mismatches (e.g. Button.jsx vs button.jsx) and missing dependencies that might go unnoticed locally.',
    suggestedFix:
      '1. Check the exact file path and letter casing in the import statement.\n2. Verify any imported package is listed in client/package.json dependencies.\n3. Run "npm run build" locally inside the frontend folder to reproduce cleanly.',
    correctedSnippet: 'cd client && npm install && npm run build',
    verificationStep: 'Confirm "npm run build" completes and outputs dist/ with zero errors.',
  },
  {
    category: 'python_module_not_found',
    title: 'Python ModuleNotFoundError',
    match: /ModuleNotFoundError:\s*No module named/i,
    confidence: 'high',
    rootCause: 'Python could not import a required package or module.',
    explanation:
      'Usually the package is missing from requirements.txt, a virtual environment is not activated, or the uvicorn/python command is running from the wrong working directory.',
    suggestedFix:
      '1. Add the missing package to requirements.txt.\n2. Install requirements inside your virtual environment or Dockerfile.\n3. Confirm your uvicorn entry module (e.g. app.main:app) matches your folder layout.',
    correctedSnippet: 'pip install -r requirements.txt\n# Freeze newly installed package if needed:\npip install <package-name>',
    verificationStep: 'Re-run your Python command or Docker build and confirm the import succeeds.',
  },
  {
    category: 'container_exit_start_cmd',
    title: 'Container Exited Immediately / Start Command Error',
    match: /exited with code [1-9]\d*|command not found|exec format error|entrypoint.*not found|uvicorn: not found/i,
    confidence: 'medium',
    rootCause: 'The container start command (CMD/ENTRYPOINT) failed or pointed to a missing executable.',
    explanation:
      'When a container starts with a wrong path, missing binary, or an uncaught startup crash, Docker exits immediately with a non-zero status code.',
    suggestedFix:
      '1. Inspect the container logs right before the exit line.\n2. Verify CMD matches a real script/binary installed in the image.\n3. Check that architecture matches your machine (e.g. arm64 on Apple Silicon).',
    correctedSnippet: '# Inspect logs from the stopped container\ndocker logs <container-name-or-id>',
    verificationStep: 'Run the container again and confirm it stays Up in "docker ps".',
  },
];

function extractRelevantErrorLines(lines, maxLines = 5) {
  const signal = /error|exception|failed|fatal|traceback|denied|refused|missing|not found|syntaxerror/i;
  const relevant = findEvidenceLines(lines, signal, maxLines);
  if (relevant.length > 0) return relevant;
  return lines
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(-maxLines)
    .map((l) => l.slice(0, 260));
}

export function analyzeErrorLog(redactedLogText = '') {
  const lines = String(redactedLogText || '').split(/\r?\n/);

  for (const rule of ERROR_RULES) {
    if (rule.match.test(redactedLogText)) {
      const evidenceLines = findEvidenceLines(lines, rule.match, 4);
      return {
        matched: true,
        category: rule.category,
        title: rule.title,
        rootCause: rule.rootCause,
        evidenceLines: evidenceLines.length > 0 ? evidenceLines : extractRelevantErrorLines(lines, 3),
        explanation: rule.explanation,
        suggestedFix: rule.suggestedFix,
        correctedSnippet: rule.correctedSnippet,
        verificationStep: rule.verificationStep,
        confidence: rule.confidence,
      };
    }
  }

  // Honest unknown-log fallback — never invent a fake root cause.
  return {
    matched: false,
    category: 'unknown',
    title: 'No Known Error Pattern Matched',
    rootCause:
      'DeployMate AI did not recognize a known deterministic error signature in this log and will not guess a root cause.',
    evidenceLines: extractRelevantErrorLines(lines, 5),
    explanation:
      'Review the highlighted error lines above carefully — the exact failure is usually the first error line before any stack trace or "exited with code" summary.',
    suggestedFix:
      '1. Start from the earliest error line above (not the final summary line).\n2. Reproduce the exact failing step locally with verbose output.\n3. Verify all required environment-variable names and file paths match your repository layout.\n4. Paste a slightly wider snippet including the command that triggered the failure.',
    correctedSnippet: '',
    verificationStep: 'Re-run the failing build or deployment step and confirm the error clears.',
    confidence: 'low',
  };
}

export const SUPPORTED_TROUBLESHOOT_CATEGORIES = ERROR_RULES.map((r) => ({
  category: r.category,
  title: r.title,
}));
