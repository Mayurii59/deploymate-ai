import { describe, expect, it } from 'vitest';
import YAML from 'yaml';
import { generateDevOpsFiles } from '../src/services/templateGenerator.js';
import { findNonEmptyEnvValues } from '../src/utils/secretPatterns.js';

function getFile(files, path) {
  return files.find((f) => f.path === path);
}

describe('templateGenerator', () => {
  it('generates valid multi-stage files for react-vite without inventing missing scripts', () => {
    const files = generateDevOpsFiles({
      repoName: 'portfolio-ui',
      detectedStack: 'react-vite',
      port: 80,
      envVariableNames: ['VITE_API_URL'],
      stackDetails: {
        appDir: '.',
        nodeVersion: '22',
        scripts: { build: true, lint: false, test: false },
      },
    });

    const dockerfile = getFile(files, 'Dockerfile');
    const workflow = getFile(files, '.github/workflows/ci-cd.yml');
    const envExample = getFile(files, '.env.example');

    expect(dockerfile.content).toContain('FROM node:22-alpine AS builder');
    expect(dockerfile.content).toContain('FROM nginx:1.27-alpine AS runner');
    expect(dockerfile.content).toContain('EXPOSE 80');

    const parsedYaml = YAML.parse(workflow.content);
    expect(parsedYaml.on).toHaveProperty('push');
    expect(parsedYaml.on).toHaveProperty('pull_request');
    expect(workflow.content).toContain('npm run build');
    expect(workflow.content).not.toContain('npm run lint');
    expect(workflow.content).not.toContain('npm test');

    expect(findNonEmptyEnvValues(envExample.content)).toEqual([]);
    expect(envExample.content).toContain('VITE_API_URL=');
  });

  it('generates valid node-express files honoring detected port/start and no invented scripts', () => {
    const files = generateDevOpsFiles({
      repoName: 'node-js-getting-started',
      detectedStack: 'node-express',
      buildCommand: '',
      startCommand: 'npm start',
      port: 5006,
      envVariableNames: ['PORT'],
      stackDetails: {
        appDir: '.',
        hasBuildScript: false,
        nodeVersion: '22',
        scripts: { start: true, build: false, lint: false, test: false },
      },
    });

    const dockerfile = getFile(files, 'Dockerfile');
    const workflow = getFile(files, '.github/workflows/ci-cd.yml');
    const envExample = getFile(files, '.env.example');

    expect(dockerfile.content).toContain('npm ci --omit=dev');
    expect(dockerfile.content).toContain('ENV PORT=5006');
    expect(dockerfile.content).toContain('EXPOSE 5006');
    expect(dockerfile.content).toContain('CMD ["npm","start"]');
    expect(dockerfile.content).not.toContain('RUN npm run build');

    const parsedYaml = YAML.parse(workflow.content);
    expect(parsedYaml.jobs['build-and-verify'].steps.length).toBeGreaterThan(2);
    expect(workflow.content).not.toContain('npm run lint');
    expect(workflow.content).not.toContain('npm test');
    expect(workflow.content).not.toContain('npm run build');

    expect(findNonEmptyEnvValues(envExample.content)).toEqual([]);
  });

  it('generates MERN files including client/server Dockerfiles and valid docker-compose.yml', () => {
    const files = generateDevOpsFiles({
      repoName: 'Music-Player',
      detectedStack: 'mern',
      port: 5000,
      envVariableNames: ['PORT', 'MONGODB_URI', 'JWT_SECRET', 'VITE_API_URL'],
      stackDetails: {
        clientDir: 'client',
        serverDir: 'server',
        serverStartCmd: 'npm start',
        usesMongo: true,
        nodeVersion: '22',
        clientScripts: { build: true, lint: true, test: false },
        serverScripts: { build: false, lint: false, test: true },
      },
    });

    expect(getFile(files, 'Dockerfile')).toBeTruthy();
    expect(getFile(files, 'client/Dockerfile')).toBeTruthy();
    const compose = getFile(files, 'docker-compose.yml');
    const workflow = getFile(files, '.github/workflows/ci-cd.yml');
    const envExample = getFile(files, '.env.example');

    const parsedCompose = YAML.parse(compose.content);
    expect(Object.keys(parsedCompose.services)).toEqual(['server', 'client', 'mongo']);
    expect(parsedCompose.services.server.ports).toContain('5000:5000');

    const parsedWorkflow = YAML.parse(workflow.content);
    expect(parsedWorkflow.on).toHaveProperty('push');
    expect(workflow.content).toContain('npm --prefix server test');
    expect(workflow.content).toContain('npm --prefix client run lint');
    expect(workflow.content).toContain('npm --prefix client run build');
    expect(workflow.content).not.toContain('npm --prefix server run lint');
    expect(workflow.content).not.toContain('npm --prefix client test');

    expect(findNonEmptyEnvValues(envExample.content)).toEqual([]);
  });

  it('generates valid python-fastapi files with requirements.txt and uvicorn', () => {
    const files = generateDevOpsFiles({
      repoName: 'fastapi-service',
      detectedStack: 'python-fastapi',
      port: 8000,
      envVariableNames: ['DATABASE_URL', 'PORT'],
      stackDetails: {
        appDir: '.',
        entryModule: 'app.main:app',
        pythonVersion: '3.12',
        hasTests: true,
      },
    });

    const dockerfile = getFile(files, 'Dockerfile');
    const workflow = getFile(files, '.github/workflows/ci-cd.yml');
    const envExample = getFile(files, '.env.example');

    expect(dockerfile.content).toContain('FROM python:3.12-slim');
    expect(dockerfile.content).toContain('pip install --no-cache-dir -r requirements.txt');
    expect(dockerfile.content).toContain('uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}');
    expect(dockerfile.content).toContain('EXPOSE 8000');

    const parsedYaml = YAML.parse(workflow.content);
    expect(parsedYaml.on).toHaveProperty('pull_request');
    expect(findNonEmptyEnvValues(envExample.content)).toEqual([]);
  });
});
