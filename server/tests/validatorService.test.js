import { describe, expect, it } from 'vitest';
import { generateDevOpsFiles } from '../src/services/templateGenerator.js';
import { validateGeneratedFiles } from '../src/services/validatorService.js';

describe('validatorService', () => {
  it('passes cleanly for freshly generated MERN files', () => {
    const files = generateDevOpsFiles({
      repoName: 'clean-mern',
      detectedStack: 'mern',
      port: 5000,
      envVariableNames: ['PORT', 'MONGODB_URI', 'JWT_SECRET', 'VITE_API_URL'],
      stackDetails: {
        clientDir: 'client',
        serverDir: 'server',
        serverStartCmd: 'npm start',
        usesMongo: true,
        clientScripts: { build: true, lint: false, test: false },
        serverScripts: { build: false, lint: false, test: false },
      },
    });

    const report = validateGeneratedFiles({
      generatedFiles: files,
      detectedStack: 'mern',
      port: 5000,
      stackDetails: { clientDir: 'client', serverDir: 'server' },
    });

    expect(report.summary.fail).toBe(0);
    expect(report.summary.warning).toBe(0);
    expect(report.summary.pass).toBeGreaterThanOrEqual(6);
  });

  it('flags mismatched port, missing start command, and hardcoded secret', () => {
    const fakeKey = ['sk', 'proj', '1234567890abcdefghijklmnop'].join('-');
    const report = validateGeneratedFiles({
      generatedFiles: [
        {
          path: 'Dockerfile',
          content: `FROM node:22-alpine\nWORKDIR /app\nCOPY . .\nRUN npm ci\nEXPOSE 3000\nENV API_KEY=${fakeKey}\n`,
        },
        {
          path: '.dockerignore',
          content: 'node_modules/\n',
        },
        {
          path: '.env.example',
          content: 'JWT_SECRET=real-looking-value\n',
        },
        {
          path: '.github/workflows/ci-cd.yml',
          content: 'on: [push\njobs: broken',
        },
      ],
      detectedStack: 'node-express',
      port: 5000,
      stackDetails: { scripts: { lint: false, test: false, build: false } },
    });

    expect(report.summary.fail).toBeGreaterThanOrEqual(5);
    const byRule = Object.fromEntries(report.items.map((item) => [item.rule, item.status]));
    expect(byRule['Exposed port check']).toBe('fail');
    expect(byRule['Dockerfile install, COPY & start command']).toBe('fail');
    expect(byRule['.dockerignore excludes secrets & artifacts']).toBe('fail');
    expect(byRule['.env.example contains names only']).toBe('fail');
    expect(byRule['Hardcoded secret scan']).toBe('fail');
    expect(byRule['CI/CD workflow valid YAML']).toBe('fail');
  });

  it('warns when .dockerignore omits build artifacts', () => {
    const report = validateGeneratedFiles({
      generatedFiles: [
        {
          path: 'Dockerfile',
          content: 'FROM node:22-alpine\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci\nCOPY . .\nEXPOSE 5000\nCMD ["npm","start"]\n',
        },
        {
          path: '.dockerignore',
          content: 'node_modules/\n.env\n',
        },
        {
          path: '.env.example',
          content: 'PORT=\n',
        },
        {
          path: '.github/workflows/ci-cd.yml',
          content: 'name: CI\non: [push]\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo ok\n',
        },
      ],
      detectedStack: 'node-express',
      port: 5000,
      stackDetails: { scripts: { lint: false, test: false, build: false } },
    });

    const item = report.items.find((i) => i.rule === '.dockerignore excludes secrets & artifacts');
    expect(item.status).toBe('warning');
  });

  it('fails when workflow invents npm scripts missing from package.json', () => {
    const report = validateGeneratedFiles({
      generatedFiles: [
        {
          path: 'Dockerfile',
          content: 'FROM node:22-alpine\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci\nCOPY . .\nEXPOSE 5000\nCMD ["npm","start"]\n',
        },
        {
          path: '.github/workflows/ci-cd.yml',
          content:
            'name: CI\non: [push]\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - run: npm run lint\n',
        },
      ],
      detectedStack: 'node-express',
      port: 5000,
      stackDetails: { scripts: { lint: false, test: false, build: false } },
    });

    const scriptCheck = report.items.find((i) => i.rule === 'CI/CD scripts match repository');
    expect(scriptCheck.status).toBe('fail');
    expect(scriptCheck.message).toContain('lint');
  });
});
