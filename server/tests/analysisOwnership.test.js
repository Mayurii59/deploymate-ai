import mongoose from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Analysis } from '../src/models/Analysis.js';
import { extractEnvVariableNames } from '../src/services/repoParser.js';

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/deploymate_ai_test_p2_ownership';

async function registerUser(baseUrl, label) {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: `User ${label}`,
      email: `user_${label}_${Date.now()}@example.com`,
      password: 'Password123!',
    }),
  });
  const json = await res.json();
  expect(res.status).toBe(201);
  return { token: json.token, userId: json.user.id };
}

describe('analysis ownership isolation and env-value safety', () => {
  let server;
  let baseUrl;
  let userA;
  let userB;
  let analysisA;
  const fakeSecretValue = 'do-not-store-secret-xyz-12345';

  beforeAll(async () => {
    await mongoose.connect(TEST_DB_URI);
    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, () => resolve());
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    userA = await registerUser(baseUrl, 'a');
    userB = await registerUser(baseUrl, 'b');

    const envVariableNames = extractEnvVariableNames(
      {
        '.env.example': `PORT=5000\nJWT_SECRET=${fakeSecretValue}\nMONGODB_URI=mongodb://u:${fakeSecretValue}@host/db\n`,
      },
      'node-express'
    );

    analysisA = await Analysis.create({
      userId: userA.userId,
      repoUrl: 'https://github.com/acme/private-demo',
      repoOwner: 'acme',
      repoName: 'private-demo',
      defaultBranch: 'develop',
      detectedStack: 'node-express',
      buildCommand: 'npm ci --omit=dev',
      startCommand: 'npm start',
      port: 5000,
      envVariableNames,
      status: 'analyzed',
    });
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('allows User A to read their own analysis and list', async () => {
    const listRes = await fetch(`${baseUrl}/api/analyses`, {
      headers: { Authorization: `Bearer ${userA.token}` },
    });
    const listJson = await listRes.json();
    expect(listRes.status).toBe(200);
    expect(listJson.analyses).toHaveLength(1);
    expect(listJson.analyses[0]._id).toBe(analysisA._id.toString());

    const detailRes = await fetch(`${baseUrl}/api/analyses/${analysisA._id}`, {
      headers: { Authorization: `Bearer ${userA.token}` },
    });
    expect(detailRes.status).toBe(200);
  });

  it('blocks User B from listing or viewing User A analysis', async () => {
    const listRes = await fetch(`${baseUrl}/api/analyses`, {
      headers: { Authorization: `Bearer ${userB.token}` },
    });
    const listJson = await listRes.json();
    expect(listRes.status).toBe(200);
    expect(listJson.analyses).toHaveLength(0);

    const detailRes = await fetch(`${baseUrl}/api/analyses/${analysisA._id}`, {
      headers: { Authorization: `Bearer ${userB.token}` },
    });
    expect(detailRes.status).toBe(404);
  });

  it('stores and returns only env-variable names, never values', async () => {
    const storedDoc = await Analysis.findById(analysisA._id).lean();
    expect(storedDoc.envVariableNames).toEqual(['JWT_SECRET', 'MONGODB_URI', 'PORT']);
    expect(JSON.stringify(storedDoc)).not.toContain(fakeSecretValue);

    const apiRes = await fetch(`${baseUrl}/api/analyses/${analysisA._id}`, {
      headers: { Authorization: `Bearer ${userA.token}` },
    });
    const apiBody = await apiRes.text();
    expect(apiRes.status).toBe(200);
    expect(apiBody).not.toContain(fakeSecretValue);
  });
});
