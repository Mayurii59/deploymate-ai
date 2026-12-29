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
});
