/**
 * Built-in sample MERN fixture used by "Try Demo Analysis".
 * Clearly labelled as demo:// — never pretends to be a live GitHub repository.
 */
export const DEMO_MERN_FIXTURE = {
  repoUrl: 'demo://sample-mern-task-tracker',
  repoOwner: 'demo-workspace',
  repoName: 'mern-task-tracker-sample',
  defaultBranch: 'sample',
  detectedStack: 'mern',
  buildCommand: 'npm --prefix client run build',
  startCommand: 'npm --prefix server start',
  port: 5000,
  envVariableNames: ['CLIENT_URL', 'JWT_SECRET', 'MONGODB_URI', 'PORT', 'VITE_API_URL'],
  stackDetails: {
    clientDir: 'client',
    serverDir: 'server',
    clientBuildCmd: 'npm run build',
    serverStartCmd: 'npm start',
    usesMongo: true,
    nodeVersion: '22',
    clientScripts: { build: true, lint: true, test: false, start: false },
    serverScripts: { build: false, lint: true, test: true, start: true },
  },
};
