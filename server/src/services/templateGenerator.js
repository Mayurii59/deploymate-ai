/**
 * Deterministic DevOps template generator.
 * Always produces valid, stack-accurate starter files without inventing npm scripts
 * or embedding any secret values.
 */

function toDockerCmdArray(commandString) {
  const parts = String(commandString || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) {
    return '["npm", "start"]';
  }
  return JSON.stringify(parts);
}

function buildEnvExample(envVariableNames = [], stack = '') {
  const names = Array.from(new Set(envVariableNames)).filter(Boolean).sort();
  if (names.length === 0) {
    if (stack === 'mern') {
      names.push('CLIENT_URL', 'JWT_SECRET', 'MONGODB_URI', 'PORT', 'VITE_API_URL');
    } else if (stack === 'react-vite') {
      names.push('VITE_API_URL');
    } else {
      names.push('PORT');
    }
  }

  return [
    '# Environment variable NAMES only — add real values locally in .env (never commit .env).',
    ...names.map((name) => `${name}=`),
    '',
  ].join('\n');
}

function buildDockerignore(stack) {
  if (stack === 'python-fastapi') {
    return [
      '__pycache__/',
      '*.py[cod]',
      '.venv/',
      'venv/',
      '.env',
      '.env.*',
      '!.env.example',
      '.git',
      '.github',
      'tests/',
      '*.log',
      '',
    ].join('\n');
  }

  return [
    'node_modules/',
    'client/node_modules/',
    'server/node_modules/',
    'dist/',
    'client/dist/',
    'build/',
    'coverage/',
    '.env',
    '.env.*',
    '!.env.example',
    '.git',
    '.github',
    '*.log',
    '.DS_Store',
    '',
  ].join('\n');
}

function generateReactViteFiles({ repoName, port = 80, envVariableNames = [], stackDetails = {} }) {
  const appDir = stackDetails.appDir && stackDetails.appDir !== '.' ? stackDetails.appDir : '';
  const workPrefix = appDir ? `${appDir}/` : '';
  const scripts = stackDetails.scripts || {};
  const nodeVersion = stackDetails.nodeVersion || '22';
  const imageName = String(repoName || 'frontend-app').toLowerCase().replace(/[^a-z0-9-]/g, '-');

  const dockerfile = [
    `# Stage 1: Build the React/Vite production bundle`,
    `FROM node:${nodeVersion}-alpine AS builder`,
    `WORKDIR /app`,
    `COPY ${workPrefix}package*.json ./`,
    `RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi`,
    appDir ? `COPY ${appDir}/ ./` : `COPY . .`,
    `RUN npm run build`,
    ``,
    `# Stage 2: Serve static assets with Nginx (SPA fallback enabled)`,
    `FROM nginx:1.27-alpine AS runner`,
    `RUN printf 'server {\\n  listen ${port};\\n  server_name _;\\n  root /usr/share/nginx/html;\\n  index index.html;\\n  location / {\\n    try_files $uri $uri/ /index.html;\\n  }\\n}\\n' > /etc/nginx/conf.d/default.conf`,
    `COPY --from=builder /app/dist /usr/share/nginx/html`,
    `EXPOSE ${port}`,
    `CMD ["nginx", "-g", "daemon off;"]`,
    ``,
  ].join('\n');

  const ciSteps = [
    `      - name: Checkout repository`,
    `        uses: actions/checkout@v4`,
    `      - name: Setup Node.js`,
    `        uses: actions/setup-node@v4`,
    `        with:`,
    `          node-version: '${nodeVersion}'`,
    `      - name: Install dependencies`,
    `        run: ${appDir ? `npm --prefix ${appDir} install` : 'if [ -f package-lock.json ]; then npm ci; else npm install; fi'}`,
  ];

  if (scripts.lint) {
    ciSteps.push(
      `      - name: Lint`,
      `        run: npm ${appDir ? `--prefix ${appDir} ` : ''}run lint`
    );
  }
  if (scripts.test) {
    ciSteps.push(
      `      - name: Test`,
      `        run: npm ${appDir ? `--prefix ${appDir} ` : ''}test`
    );
  }
  if (scripts.build) {
    ciSteps.push(
      `      - name: Build production bundle`,
      `        run: npm ${appDir ? `--prefix ${appDir} ` : ''}run build`
    );
  }
  ciSteps.push(
    `      - name: Build Docker image`,
    `        run: docker build -t ${imageName}:ci .`
  );

  const workflow = [
    `name: CI/CD Pipeline`,
    ``,
    `on:`,
    `  push:`,
    `    branches: [main, master]`,
    `  pull_request:`,
    `    branches: [main, master]`,
    ``,
    `jobs:`,
    `  build-and-verify:`,
    `    runs-on: ubuntu-latest`,
    `    steps:`,
    ...ciSteps,
    ``,
  ].join('\n');

  return [
    {
      path: 'Dockerfile',
      language: 'dockerfile',
      content: dockerfile,
      explanation: `Multi-stage Dockerfile that compiles the Vite app into static files and serves them via Nginx on port ${port} with SPA routing support.`,
      isEdited: false,
    },
    {
      path: '.dockerignore',
      language: 'text',
      content: buildDockerignore('react-vite'),
      explanation: 'Excludes node_modules, dist, .env files, and local artifacts to keep Docker builds fast and prevent leaking secrets.',
      isEdited: false,
    },
    {
      path: '.env.example',
      language: 'dotenv',
      content: buildEnvExample(envVariableNames, 'react-vite'),
      explanation: 'Documents required frontend environment-variable names without storing any real values.',
      isEdited: false,
    },
    {
      path: '.github/workflows/ci-cd.yml',
      language: 'yaml',
      content: workflow,
      explanation: 'Runs on push and pull request to install dependencies, execute only the scripts that actually exist in package.json, and build the Docker image.',
      isEdited: false,
    },
  ];
}

function generateNodeExpressFiles({
  repoName,
  startCommand = 'npm start',
  port = 5000,
  envVariableNames = [],
  stackDetails = {},
}) {
  const appDir = stackDetails.appDir && stackDetails.appDir !== '.' ? stackDetails.appDir : '';
  const workPrefix = appDir ? `${appDir}/` : '';
  const scripts = stackDetails.scripts || {};
  const hasBuild = Boolean(scripts.build ?? stackDetails.hasBuildScript);
  const nodeVersion = stackDetails.nodeVersion || '22';
  const imageName = String(repoName || 'express-api').toLowerCase().replace(/[^a-z0-9-]/g, '-');

  const dockerfileLines = [
    `FROM node:${nodeVersion}-alpine`,
    `WORKDIR /app`,
    `ENV NODE_ENV=production`,
    `ENV PORT=${port}`,
    `COPY ${workPrefix}package*.json ./`,
    // Install production dependencies cleanly whether or not a lockfile is present.
    `RUN if [ -f package-lock.json ]; then npm ci --omit=dev; else npm install --omit=dev; fi`,
    appDir ? `COPY ${appDir}/ ./` : `COPY . .`,
  ];

  if (hasBuild) {
    dockerfileLines.push(`RUN npm run build`);
  }

  dockerfileLines.push(`EXPOSE ${port}`, `CMD ${toDockerCmdArray(startCommand)}`, ``);

  const ciSteps = [
    `      - name: Checkout repository`,
    `        uses: actions/checkout@v4`,
    `      - name: Setup Node.js`,
    `        uses: actions/setup-node@v4`,
    `        with:`,
    `          node-version: '${nodeVersion}'`,
    `      - name: Install dependencies`,
    `        run: ${appDir ? `npm --prefix ${appDir} install` : 'if [ -f package-lock.json ]; then npm ci; else npm install; fi'}`,
  ];

  if (scripts.lint) {
    ciSteps.push(
      `      - name: Lint`,
      `        run: npm ${appDir ? `--prefix ${appDir} ` : ''}run lint`
    );
  }
  if (scripts.test) {
    ciSteps.push(
      `      - name: Test`,
      `        run: npm ${appDir ? `--prefix ${appDir} ` : ''}test`
    );
  }
  if (hasBuild) {
    ciSteps.push(
      `      - name: Build`,
      `        run: npm ${appDir ? `--prefix ${appDir} ` : ''}run build`
    );
  }
  ciSteps.push(
    `      - name: Build Docker image`,
    `        run: docker build -t ${imageName}:ci .`
  );

  const workflow = [
    `name: CI/CD Pipeline`,
    ``,
    `on:`,
    `  push:`,
    `    branches: [main, master]`,
    `  pull_request:`,
    `    branches: [main, master]`,
    ``,
    `jobs:`,
    `  build-and-verify:`,
    `    runs-on: ubuntu-latest`,
    `    steps:`,
    ...ciSteps,
    ``,
  ].join('\n');

  const files = [
    {
      path: 'Dockerfile',
      language: 'dockerfile',
      content: dockerfileLines.join('\n'),
      explanation: `Installs production dependencies on Node ${nodeVersion} Alpine, sets PORT=${port}, exposes port ${port}, and launches the app with "${startCommand}".`,
      isEdited: false,
    },
    {
      path: '.dockerignore',
      language: 'text',
      content: buildDockerignore('node-express'),
      explanation: 'Prevents node_modules, .env secrets, logs, and build artifacts from entering the Docker image.',
      isEdited: false,
    },
    {
      path: '.env.example',
      language: 'dotenv',
      content: buildEnvExample(envVariableNames, 'node-express'),
      explanation: 'Lists detected environment-variable names only — keep actual secrets inside your local .env or hosting dashboard.',
      isEdited: false,
    },
    {
      path: '.github/workflows/ci-cd.yml',
      language: 'yaml',
      content: workflow,
      explanation: 'Valid GitHub Actions workflow running on push/PR. Executes only lint/test/build scripts that exist in package.json, then builds the Docker image.',
      isEdited: false,
    },
  ];

  return files;
}

function generateMernFiles({ repoName, port = 5000, envVariableNames = [], stackDetails = {} }) {
  const clientDir = stackDetails.clientDir || 'client';
  const serverDir = stackDetails.serverDir || 'server';
  const serverStartCmd = stackDetails.serverStartCmd || 'npm start';
  const usesMongo = Boolean(stackDetails.usesMongo);
  const nodeVersion = stackDetails.nodeVersion || '22';
  const clientScripts = stackDetails.clientScripts || {};
  const serverScripts = stackDetails.serverScripts || {};
  const slug = String(repoName || 'mern-app').toLowerCase().replace(/[^a-z0-9-]/g, '-');

  const serverDockerfileLines = [
    `FROM node:${nodeVersion}-alpine`,
    `WORKDIR /app`,
    `ENV NODE_ENV=production`,
    `ENV PORT=${port}`,
    `COPY ${serverDir}/package*.json ./`,
    `RUN if [ -f package-lock.json ]; then npm ci --omit=dev; else npm install --omit=dev; fi`,
    `COPY ${serverDir}/ ./`,
  ];
  if (serverScripts.build) {
    serverDockerfileLines.push(`RUN npm run build`);
  }
  serverDockerfileLines.push(`EXPOSE ${port}`, `CMD ${toDockerCmdArray(serverStartCmd)}`, ``);

  const clientDockerfile = [
    `# Stage 1: Build React/Vite frontend`,
    `FROM node:${nodeVersion}-alpine AS builder`,
    `WORKDIR /app`,
    `COPY ${clientDir}/package*.json ./`,
    `RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi`,
    `COPY ${clientDir}/ ./`,
    `RUN npm run build`,
    ``,
    `# Stage 2: Serve static bundle with Nginx`,
    `FROM nginx:1.27-alpine AS runner`,
    `RUN printf 'server {\\n  listen 80;\\n  server_name _;\\n  root /usr/share/nginx/html;\\n  index index.html;\\n  location / {\\n    try_files $uri $uri/ /index.html;\\n  }\\n}\\n' > /etc/nginx/conf.d/default.conf`,
    `COPY --from=builder /app/dist /usr/share/nginx/html`,
    `EXPOSE 80`,
    `CMD ["nginx", "-g", "daemon off;"]`,
    ``,
  ].join('\n');

  const serverEnvLines = Array.from(new Set(['PORT', ...envVariableNames]))
    .filter((name) => !name.startsWith('VITE_'))
    .sort()
    .map((name) => `      - ${name}=\${${name}:-}`);

  const composeLines = [
    `services:`,
    `  server:`,
    `    build:`,
    `      context: .`,
    `      dockerfile: Dockerfile`,
    `    ports:`,
    `      - "${port}:${port}"`,
    `    environment:`,
    ...serverEnvLines,
  ];

  if (usesMongo) {
    composeLines.push(`    depends_on:`, `      - mongo`);
  }

  composeLines.push(
    ``,
    `  client:`,
    `    build:`,
    `      context: .`,
    `      dockerfile: ${clientDir}/Dockerfile`,
    `    ports:`,
    `      - "5173:80"`,
    `    depends_on:`,
    `      - server`
  );

  if (usesMongo) {
    composeLines.push(
      ``,
      `  mongo:`,
      `    image: mongo:7`,
      `    ports:`,
      `      - "27017:27017"`,
      `    volumes:`,
      `      - mongo_data:/data/db`,
      ``,
      `volumes:`,
      `  mongo_data:`
    );
  }
  composeLines.push(``);

  const ciSteps = [
    `      - name: Checkout repository`,
    `        uses: actions/checkout@v4`,
    `      - name: Setup Node.js`,
    `        uses: actions/setup-node@v4`,
    `        with:`,
    `          node-version: '${nodeVersion}'`,
    `      - name: Install server dependencies`,
    `        run: npm --prefix ${serverDir} install`,
    `      - name: Install client dependencies`,
    `        run: npm --prefix ${clientDir} install`,
  ];

  if (serverScripts.lint) {
    ciSteps.push(`      - name: Lint server`, `        run: npm --prefix ${serverDir} run lint`);
  }
  if (serverScripts.test) {
    ciSteps.push(`      - name: Test server`, `        run: npm --prefix ${serverDir} test`);
  }
  if (serverScripts.build) {
    ciSteps.push(`      - name: Build server`, `        run: npm --prefix ${serverDir} run build`);
  }
  if (clientScripts.lint) {
    ciSteps.push(`      - name: Lint client`, `        run: npm --prefix ${clientDir} run lint`);
  }
  if (clientScripts.test) {
    ciSteps.push(`      - name: Test client`, `        run: npm --prefix ${clientDir} test`);
  }
  if (clientScripts.build) {
    ciSteps.push(`      - name: Build client`, `        run: npm --prefix ${clientDir} run build`);
  }

  ciSteps.push(
    `      - name: Build server Docker image`,
    `        run: docker build -t ${slug}-server:ci -f Dockerfile .`,
    `      - name: Build client Docker image`,
    `        run: docker build -t ${slug}-client:ci -f ${clientDir}/Dockerfile .`
  );

  const workflow = [
    `name: CI/CD Pipeline`,
    ``,
    `on:`,
    `  push:`,
    `    branches: [main, master]`,
    `  pull_request:`,
    `    branches: [main, master]`,
    ``,
    `jobs:`,
    `  build-and-verify:`,
    `    runs-on: ubuntu-latest`,
    `    steps:`,
    ...ciSteps,
    ``,
  ].join('\n');

  return [
    {
      path: 'Dockerfile',
      language: 'dockerfile',
      content: serverDockerfileLines.join('\n'),
      explanation: `Production Dockerfile for the ${serverDir}/ backend API exposing port ${port} and running "${serverStartCmd}".`,
      isEdited: false,
    },
    {
      path: `${clientDir}/Dockerfile`,
      language: 'dockerfile',
      content: clientDockerfile,
      explanation: `Multi-stage Dockerfile for the ${clientDir}/ frontend serving the Vite production build through Nginx on port 80.`,
      isEdited: false,
    },
    {
      path: '.dockerignore',
      language: 'text',
      content: buildDockerignore('mern'),
      explanation: 'Excludes node_modules, dist, .env files, and local caches across both client and server folders.',
      isEdited: false,
    },
    {
      path: 'docker-compose.yml',
      language: 'yaml',
      content: composeLines.join('\n'),
      explanation: usesMongo
        ? 'Runs client (5173->80), server, and MongoDB locally together with a persistent volume and env-variable placeholders.'
        : 'Runs client (5173->80) and server services locally together with env-variable placeholders.',
      isEdited: false,
    },
    {
      path: '.env.example',
      language: 'dotenv',
      content: buildEnvExample(envVariableNames, 'mern'),
      explanation: 'Lists all detected frontend and backend environment-variable names with blank values only.',
      isEdited: false,
    },
    {
      path: '.github/workflows/ci-cd.yml',
      language: 'yaml',
      content: workflow,
      explanation: 'CI/CD pipeline installing both client and server dependencies, running only existing scripts, and building both Docker images.',
      isEdited: false,
    },
  ];
}

function generateFastApiFiles({ repoName, port = 8000, envVariableNames = [], stackDetails = {} }) {
  const appDir = stackDetails.appDir && stackDetails.appDir !== '.' ? stackDetails.appDir : '';
  const workPrefix = appDir ? `${appDir}/` : '';
  const entryModule = stackDetails.entryModule || 'main:app';
  const pythonVersion = stackDetails.pythonVersion || '3.12';
  const imageName = String(repoName || 'fastapi-app').toLowerCase().replace(/[^a-z0-9-]/g, '-');

  const dockerfile = [
    `FROM python:${pythonVersion}-slim`,
    `WORKDIR /app`,
    `ENV PYTHONDONTWRITEBYTECODE=1`,
    `ENV PYTHONUNBUFFERED=1`,
    `ENV PORT=${port}`,
    `COPY ${workPrefix}requirements.txt ./requirements.txt`,
    `RUN pip install --no-cache-dir -r requirements.txt`,
    appDir ? `COPY ${appDir}/ ./` : `COPY . .`,
    `EXPOSE ${port}`,
    `CMD ["sh", "-c", "uvicorn ${entryModule} --host 0.0.0.0 --port \${PORT:-${port}}"]`,
    ``,
  ].join('\n');

  const ciSteps = [
    `      - name: Checkout repository`,
    `        uses: actions/checkout@v4`,
    `      - name: Setup Python`,
    `        uses: actions/setup-python@v5`,
    `        with:`,
    `          python-version: '${pythonVersion}'`,
    `      - name: Install dependencies`,
    `        run: pip install -r ${workPrefix}requirements.txt`,
  ];

  if (stackDetails.hasTests) {
    ciSteps.push(
      `      - name: Syntax check Python files`,
      `        run: python -m compileall -q ${appDir || '.'}`
    );
  }
  ciSteps.push(
    `      - name: Build Docker image`,
    `        run: docker build -t ${imageName}:ci .`
  );

  const workflow = [
    `name: CI/CD Pipeline`,
    ``,
    `on:`,
    `  push:`,
    `    branches: [main, master]`,
    `  pull_request:`,
    `    branches: [main, master]`,
    ``,
    `jobs:`,
    `  build-and-verify:`,
    `    runs-on: ubuntu-latest`,
    `    steps:`,
    ...ciSteps,
    ``,
  ].join('\n');

  return [
    {
      path: 'Dockerfile',
      language: 'dockerfile',
      content: dockerfile,
      explanation: `Installs Python requirements on python:${pythonVersion}-slim, binds uvicorn to 0.0.0.0, and reads PORT (defaulting to ${port}).`,
      isEdited: false,
    },
    {
      path: '.dockerignore',
      language: 'text',
      content: buildDockerignore('python-fastapi'),
      explanation: 'Excludes virtual environments, __pycache__, .env files, and tests from the container image.',
      isEdited: false,
    },
    {
      path: '.env.example',
      language: 'dotenv',
      content: buildEnvExample(envVariableNames, 'python-fastapi'),
      explanation: 'Documents detected environment-variable names with blank values only.',
      isEdited: false,
    },
    {
      path: '.github/workflows/ci-cd.yml',
      language: 'yaml',
      content: workflow,
      explanation: 'Installs requirements.txt on push/PR and verifies that the FastAPI Docker image builds cleanly.',
      isEdited: false,
    },
  ];
}

export function generateDevOpsFiles(analysisInput) {
  const { detectedStack } = analysisInput;

  switch (detectedStack) {
    case 'react-vite':
      return generateReactViteFiles(analysisInput);
    case 'node-express':
      return generateNodeExpressFiles(analysisInput);
    case 'mern':
      return generateMernFiles(analysisInput);
    case 'python-fastapi':
      return generateFastApiFiles(analysisInput);
    default:
      throw new Error(`Unsupported stack for template generation: ${detectedStack || 'unknown'}`);
  }
}

export function buildTemplateExplanation({ repoOwner, repoName, detectedStack, port, generatedFiles = [] }) {
  const fileSummaries = generatedFiles.map((file) => ({
    path: file.path,
    summary: file.explanation || `Generated configuration file ${file.path}.`,
  }));

  const nextSteps = [
    'Review each generated file in the Generated Files tab and edit any port, path, or command that needs adjustment.',
    'Check the Validation Report tab to resolve any warning or fail items before approving.',
    'Click Approve to unlock the ZIP archive download.',
    'Extract the ZIP into your repository root (keeping .github/workflows/ci-cd.yml intact).',
    'Copy .env.example to .env locally and add your own secret values (never commit .env).',
    detectedStack === 'mern'
      ? 'Run "docker compose up --build" locally to test client, server, and database together.'
      : `Build and run locally with "docker build -t ${repoName.toLowerCase()} ." and "docker run -p ${port}:${port} ${repoName.toLowerCase()}".`,
  ];

  return {
    summary: `DeployMate AI prepared ${generatedFiles.length} deployment files for ${repoOwner}/${repoName} (${detectedStack}) configured for port ${port || 'default'}. Nothing is exported until you review and approve.`,
    fileSummaries,
    nextSteps,
  };
}
