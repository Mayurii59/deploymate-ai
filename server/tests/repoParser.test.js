import { describe, expect, it } from 'vitest';
import { parseRepository } from '../src/services/repoParser.js';

describe('parseRepository', () => {
  it('detects a React + Vite project', () => {
    const result = parseRepository({
      filePaths: ['package.json', 'vite.config.js', 'src/App.jsx'],
      files: {
        'package.json': JSON.stringify({
          scripts: { dev: 'vite', build: 'vite build' },
          dependencies: { react: '^18.3.0', 'react-dom': '^18.3.0' },
          devDependencies: { vite: '^6.0.0' },
        }),
        'src/App.jsx': 'const url = import.meta.env.VITE_API_URL;',
      },
    });

    expect(result.supported).toBe(true);
    expect(result.detectedStack).toBe('react-vite');
    expect(result.buildCommand).toBe('npm run build');
    expect(result.port).toBe(80);
    expect(result.envVariableNames).toContain('VITE_API_URL');
  });

  it('detects a Node.js / Express backend and extracts port + env names', () => {
    const result = parseRepository({
      filePaths: ['package.json', 'src/server.js'],
      files: {
        'package.json': JSON.stringify({
          scripts: { start: 'node src/server.js' },
          dependencies: { express: '^4.21.0', mongoose: '^8.0.0' },
        }),
        'src/server.js':
          'const port = process.env.PORT || 4000; const db = process.env.MONGODB_URI; app.listen(port);',
      },
    });

    expect(result.supported).toBe(true);
    expect(result.detectedStack).toBe('node-express');
    expect(result.startCommand).toBe('npm start');
    expect(result.port).toBe(4000);
    expect(result.envVariableNames).toEqual(['MONGODB_URI', 'PORT']);
    expect(result.stackDetails.usesMongo).toBe(true);
  });

  it('detects a MERN monorepo with client and server folders', () => {
    const result = parseRepository({
      filePaths: ['client/package.json', 'server/package.json', 'server/server.js'],
      files: {
        'client/package.json': JSON.stringify({
          scripts: { build: 'vite build' },
          dependencies: { react: '^18.3.0' },
          devDependencies: { vite: '^6.0.0' },
        }),
        'server/package.json': JSON.stringify({
          scripts: { start: 'node server.js' },
          dependencies: { express: '^4.21.0', mongoose: '^8.0.0' },
        }),
        '.env.example': 'PORT=5000\nMONGODB_URI=\nJWT_SECRET=\n',
      },
    });

    expect(result.supported).toBe(true);
    expect(result.detectedStack).toBe('mern');
    expect(result.buildCommand).toBe('npm --prefix client run build');
    expect(result.startCommand).toBe('npm --prefix server start');
    expect(result.envVariableNames).toEqual(['JWT_SECRET', 'MONGODB_URI', 'PORT']);
  });

  it('detects a Python / FastAPI project', () => {
    const result = parseRepository({
      filePaths: ['requirements.txt', 'app/main.py'],
      files: {
        'requirements.txt': 'fastapi==0.115.0\nuvicorn[standard]==0.32.0\n',
        'app/main.py': 'import os\nDB_URL = os.getenv("DATABASE_URL")\n',
      },
    });

    expect(result.supported).toBe(true);
    expect(result.detectedStack).toBe('python-fastapi');
    expect(result.startCommand).toContain('uvicorn app.main:app');
    expect(result.port).toBe(8000);
    expect(result.envVariableNames).toContain('DATABASE_URL');
  });

  it('returns unsupported instead of guessing for unknown stacks', () => {
    const result = parseRepository({
      filePaths: ['Cargo.toml', 'src/main.rs'],
      files: {
        'Cargo.toml': '[package]\nname = "hello-rust"',
      },
    });

    expect(result.supported).toBe(false);
    expect(result.detectedStack).toBe('unsupported');
    expect(result.error).toMatch(/supports/i);
  });

  it('identifies Node.js library/package repos like expressjs/express shape honestly', () => {
    const result = parseRepository({
      filePaths: ['package.json', 'index.js', 'lib/express.js'],
      files: {
        'package.json': JSON.stringify({
          name: 'express',
          description: 'Fast, unopinionated, minimalist web framework',
          main: 'index.js',
          dependencies: {
            accepts: '^2.0.0',
            'body-parser': '^2.0.0',
            'content-type': '^1.0.5',
          },
          devDependencies: {
            eslint: '^9.0.0',
            mocha: '^10.0.0',
          },
          scripts: {
            lint: 'eslint .',
            test: 'mocha --require test/support/env',
          },
        }),
        'index.js': "module.exports = require('./lib/express');\n",
      },
    });

    expect(result.supported).toBe(false);
    expect(result.detectedStack).toBe('unsupported');
    expect(result.stackLabel).toBe('Node.js Library / Package');
    expect(result.startCommand).toBe('');
    expect(result.port).toBeNull();
    expect(result.error).toMatch(/library\/package repository/i);
    expect(result.error).toMatch(/no start command or server port/i);
  });

  it('still detects a normal deployable Express app with a start script', () => {
    const result = parseRepository({
      filePaths: ['package.json', 'index.js'],
      files: {
        'package.json': JSON.stringify({
          name: 'node-js-getting-started',
          main: 'index.js',
          scripts: {
            start: 'node index.js',
          },
          dependencies: {
            express: '^4.21.0',
          },
        }),
        'index.js':
          "const express = require('express'); const port = process.env.PORT || 5006; express().listen(port, () => console.log(port));",
      },
    });

    expect(result.supported).toBe(true);
    expect(result.detectedStack).toBe('node-express');
    expect(result.startCommand).toBe('npm start');
    expect(result.port).toBe(5006);
  });
});
