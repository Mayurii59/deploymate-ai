import AdmZip from 'adm-zip';
import mongoose from 'mongoose';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { runTroubleshootingAgent } from '../src/agents/troubleshootingAgent.js';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { Analysis } from '../src/models/Analysis.js';
import { TroubleshootingReport } from '../src/models/TroubleshootingReport.js';
import { MAX_LOG_LENGTH } from '../src/utils/truncate.js';

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/deploymate_ai_test_p4_workflow';

async function registerUser(baseUrl, label) {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: `P4 User ${label}`,
      email: `p4_${label}_${Date.now()}@example.com`,
      password: 'Password123!',
    }),
  });
  const json = await res.json();
  expect(res.status).toBe(201);
  return { token: json.token, userId: json.user.id };
}

describe('Phase 4 troubleshooting, history deletion, demo analysis & settings', () => {
  let server;
  let baseUrl;
  let userA;
  let userB;
  let originalGeminiKey;

  beforeAll(async () => {
    originalGeminiKey = env.geminiApiKey;
    await mongoose.connect(TEST_DB_URI);
    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, () => resolve());
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
    userA = await registerUser(baseUrl, 'a');
    userB = await registerUser(baseUrl, 'b');
  });

  afterAll(async () => {
    env.geminiApiKey = originalGeminiKey;
    vi.restoreAllMocks();
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('falls back cleanly to demo mode when Gemini fails during troubleshooting', async () => {
    env.geminiApiKey = 'synthetic-test-key-only';
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));

    try {
      const diagnosis = await runTroubleshootingAgent({
        rawLogText: 'Error: listen EADDRINUSE: address already in use :::5000',
      });

      expect(diagnosis.aiMode).toBe('demo');
      expect(diagnosis.category).toBe('port_in_use');
      expect(diagnosis.aiNote).toMatch(/fell back|unavailable/i);
    } finally {
      env.geminiApiKey = '';
      vi.unstubAllGlobals();
    }
  });

  it('creates demo analysis, reuses it on repeat click, excludes from metrics, and supports approve/ZIP', async () => {
    const headersA = { Authorization: `Bearer ${userA.token}` };

    const firstRes = await fetch(`${baseUrl}/api/analyses/demo`, { method: 'POST', headers: headersA });
    const firstJson = await firstRes.json();
    expect(firstRes.status).toBe(201);
    expect(firstJson.reused).toBe(false);
    expect(firstJson.analysis.isDemo).toBe(true);
    expect(firstJson.analysis.repoUrl).toMatch(/^demo:\/\//);
    expect(firstJson.analysis.status).toBe('waiting_for_approval');
    expect(firstJson.analysis.generatedFiles.length).toBeGreaterThanOrEqual(5);

    const demoId = firstJson.analysis._id;

    // Repeat click reuses existing demo analysis instead of duplicating.
    const secondRes = await fetch(`${baseUrl}/api/analyses/demo`, { method: 'POST', headers: headersA });
    const secondJson = await secondRes.json();
    expect(secondRes.status).toBe(200);
    expect(secondJson.reused).toBe(true);
    expect(secondJson.analysis._id).toBe(demoId);

    // Dashboard metrics exclude demo analyses from successfulAnalyses and filesGenerated.
    const listRes = await fetch(`${baseUrl}/api/analyses`, { headers: headersA });
    const listJson = await listRes.json();
    expect(listJson.stats.totalAnalyses).toBe(1);
    expect(listJson.stats.demoCount).toBe(1);
    expect(listJson.stats.successfulAnalyses).toBe(0);
    expect(listJson.stats.filesGenerated).toBe(0);

    // Approve & download ZIP works through the same gate.
    expect((await fetch(`${baseUrl}/api/analyses/${demoId}/download`, { headers: headersA })).status).toBe(403);
    expect((await fetch(`${baseUrl}/api/analyses/${demoId}/approve`, { method: 'POST', headers: headersA })).status).toBe(200);
    const zipRes = await fetch(`${baseUrl}/api/analyses/${demoId}/download`, { headers: headersA });
    expect(zipRes.status).toBe(200);
    const zip = new AdmZip(Buffer.from(await zipRes.arrayBuffer()));
    expect(zip.getEntries().map((e) => e.entryName)).toContain('.github/workflows/ci-cd.yml');
    expect(zip.getEntries().map((e) => e.entryName)).toContain('docker-compose.yml');
  });

  it('redacts secrets, truncates logs, enforces ownership, and unlinks reports on analysis delete', async () => {
    const headersA = {
      Authorization: `Bearer ${userA.token}`,
      'Content-Type': 'application/json',
    };
    const headersB = {
      Authorization: `Bearer ${userB.token}`,
      'Content-Type': 'application/json',
    };

    const realAnalysis = await Analysis.create({
      userId: userA.userId,
      repoUrl: 'https://github.com/acme/sample-express',
      repoOwner: 'acme',
      repoName: 'sample-express',
      detectedStack: 'node-express',
      port: 5000,
      status: 'waiting_for_approval',
    });

    const fakeSecret = 'superSecretPassForMongo99';
    const rawLog = `MongoServerError: bad auth mongodb+srv://user:${fakeSecret}@cluster.test/db\n${'a'.repeat(
      MAX_LOG_LENGTH + 500
    )}`;

    // User B cannot link a troubleshooting report to User A's analysis.
    const hijackRes = await fetch(`${baseUrl}/api/troubleshoot`, {
      method: 'POST',
      headers: headersB,
      body: JSON.stringify({ logText: rawLog, analysisId: realAnalysis._id }),
    });
    expect(hijackRes.status).toBe(404);

    // User A creates linked report -> redacted & truncated.
    const createRes = await fetch(`${baseUrl}/api/troubleshoot`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({ logText: rawLog, analysisId: realAnalysis._id }),
    });
    const createJson = await createRes.json();
    expect(createRes.status).toBe(201);
    const reportId = createJson.report._id;
    expect(createJson.report.wasTruncated).toBe(true);
    expect(createJson.report.redactedCount).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(createJson.report)).not.toContain(fakeSecret);

    const storedReport = await TroubleshootingReport.findById(reportId).lean();
    expect(storedReport.logText).not.toContain(fakeSecret);

    // User B cannot view or delete User A's report or analysis.
    expect((await fetch(`${baseUrl}/api/troubleshoot/${reportId}`, { headers: headersB })).status).toBe(404);
    expect(
      (await fetch(`${baseUrl}/api/troubleshoot/${reportId}`, { method: 'DELETE', headers: headersB })).status
    ).toBe(404);
    expect(
      (await fetch(`${baseUrl}/api/analyses/${realAnalysis._id}`, { method: 'DELETE', headers: headersB })).status
    ).toBe(404);

    // User A deletes analysis -> linked troubleshooting report remains saved with analysisId: null.
    const delAnalysisRes = await fetch(`${baseUrl}/api/analyses/${realAnalysis._id}`, {
      method: 'DELETE',
      headers: headersA,
    });
    expect(delAnalysisRes.status).toBe(200);

    const afterUnlink = await TroubleshootingReport.findById(reportId).lean();
    expect(afterUnlink).not.toBeNull();
    expect(afterUnlink.analysisId).toBeNull();

    // User A deletes report cleanly.
    expect(
      (await fetch(`${baseUrl}/api/troubleshoot/${reportId}`, { method: 'DELETE', headers: headersA })).status
    ).toBe(200);
    expect(await TroubleshootingReport.findById(reportId)).toBeNull();
  });

  it('validates settings display-name update and returns boolean aiConfigured only', async () => {
    const headersA = {
      Authorization: `Bearer ${userA.token}`,
      'Content-Type': 'application/json',
    };

    const meRes = await fetch(`${baseUrl}/api/auth/me`, { headers: headersA });
    const meJson = await meRes.json();
    expect(meRes.status).toBe(200);
    expect(typeof meJson.aiConfigured).toBe('boolean');
    expect(meJson).not.toHaveProperty('geminiApiKey');

    const badNameRes = await fetch(`${baseUrl}/api/auth/me`, {
      method: 'PATCH',
      headers: headersA,
      body: JSON.stringify({ name: 'A' }),
    });
    expect(badNameRes.status).toBe(400);

    const goodNameRes = await fetch(`${baseUrl}/api/auth/me`, {
      method: 'PATCH',
      headers: headersA,
      body: JSON.stringify({ name: 'Mayuri Patidar' }),
    });
    const goodNameJson = await goodNameRes.json();
    expect(goodNameRes.status).toBe(200);
    expect(goodNameJson.user.name).toBe('Mayuri Patidar');
  });
});
