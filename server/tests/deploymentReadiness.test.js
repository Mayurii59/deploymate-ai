import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { env, validateRequiredEnv } from '../src/config/env.js';

async function withApp(clientUrl, run) {
  const previousClientUrl = env.clientUrl;
  env.clientUrl = clientUrl;
  const app = createApp();
  let server;
  await new Promise((resolve) => {
    server = app.listen(0, () => resolve());
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    await run(baseUrl);
  } finally {
    env.clientUrl = previousClientUrl;
    await new Promise((resolve) => server.close(resolve));
  }
}

describe('deployment readiness: CORS and production env validation', () => {
  const originalClientUrl = env.clientUrl;

  afterEach(() => {
    env.clientUrl = originalClientUrl;
  });

  it('allows CLIENT_URL with and without trailing slash', async () => {
    await withApp('https://deploymate-ai.vercel.app/', async (baseUrl) => {
      const exactRes = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: 'https://deploymate-ai.vercel.app' },
      });
      expect(exactRes.status).toBe(200);
      expect(exactRes.headers.get('access-control-allow-origin')).toBe(
        'https://deploymate-ai.vercel.app'
      );

      const slashRes = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: 'https://deploymate-ai.vercel.app/' },
      });
      expect(slashRes.status).toBe(200);
    });
  });

  it('returns HTTP 403 for disallowed CORS origins instead of 500', async () => {
    await withApp('https://deploymate-ai.vercel.app', async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: 'https://evil-example.com' },
      });
      const body = await res.json();
      expect(res.status).toBe(403);
      expect(body.error).toMatch(/not allowed by CORS/i);
    });
  });

  it('throws a clear production error when MONGODB_URI or JWT_SECRET is missing', () => {
    expect(() =>
      validateRequiredEnv({
        nodeEnv: 'production',
        jwtSecret: 'synthetic-jwt-secret',
        mongoUri: '',
      })
    ).toThrow(/MONGODB_URI must be set in production/i);

    expect(() =>
      validateRequiredEnv({
        nodeEnv: 'production',
        jwtSecret: '',
        mongoUri: 'mongodb://example:27017/app',
      })
    ).toThrow(/JWT_SECRET must be set in production/i);

    expect(() =>
      validateRequiredEnv({
        nodeEnv: 'production',
        jwtSecret: 'synthetic-jwt-secret',
        mongoUri: 'mongodb://example:27017/app',
      })
    ).not.toThrow();
  });

  it('keeps local development/demo defaults unchanged when GEMINI_API_KEY is absent', () => {
    expect(() =>
      validateRequiredEnv({
        nodeEnv: 'development',
        jwtSecret: '',
        mongoUri: '',
      })
    ).not.toThrow();
    expect(env.aiMode).toBe('demo');
  });
});
