import AdmZip from 'adm-zip';
import mongoose from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { executeResumeGenerationWorkflow } from '../src/agents/workflowOrchestrator.js';
import { createInitialPlan, markStepCompleted } from '../src/agents/plannerAgent.js';
import { createApp } from '../src/app.js';
import { Analysis } from '../src/models/Analysis.js';

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/deploymate_ai_test_p3_workflow';

async function registerUser(baseUrl, label) {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: `P3 User ${label}`,
      email: `p3_${label}_${Date.now()}@example.com`,
      password: 'Password123!',
    }),
  });
  const json = await res.json();
  expect(res.status).toBe(201);
  return { token: json.token, userId: json.user.id };
}

describe('Phase 3 workflow, editing, approval, ZIP download & ownership isolation', () => {
  let server;
  let baseUrl;
  let userA;
  let userB;
  let analysisA;

  beforeAll(async () => {
    await mongoose.connect(TEST_DB_URI);
    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, () => resolve());
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    userA = await registerUser(baseUrl, 'a');
    userB = await registerUser(baseUrl, 'b');

    let steps = createInitialPlan();
    steps = markStepCompleted(steps, 'repo_analysis', 'Detected Node.js / Express on port 5006.');

    analysisA = await Analysis.create({
      userId: userA.userId,
      repoUrl: 'https://github.com/heroku/node-js-getting-started',
      repoOwner: 'heroku',
      repoName: 'node-js-getting-started',
      defaultBranch: 'main',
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
      agentSteps: steps,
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

  it('resumes an existing "analyzed" record into waiting_for_approval and is idempotent', async () => {
    await executeResumeGenerationWorkflow(analysisA._id);

    const updated = await Analysis.findById(analysisA._id);
    expect(updated.status).toBe('waiting_for_approval');
    expect(updated.generatedFiles.length).toBeGreaterThanOrEqual(4);
    expect(updated.validationReport.summary.fail).toBe(0);
    expect(updated.explanation.summary).toBeTruthy();

    const fileCountBefore = updated.generatedFiles.length;
    const secondCall = await fetch(`${baseUrl}/api/analyses/${analysisA._id}/generate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${userA.token}` },
    });
    const secondJson = await secondCall.json();
    expect(secondCall.status).toBe(200);
    expect(secondJson.started).toBe(false);
    expect(secondJson.analysis.generatedFiles.length).toBe(fileCountBefore);

    // Dashboard metrics count waiting_for_approval as successful in Phase 3.
    const listRes = await fetch(`${baseUrl}/api/analyses`, {
      headers: { Authorization: `Bearer ${userA.token}` },
    });
    const listJson = await listRes.json();
    expect(listJson.stats.successfulAnalyses).toBe(1);
    expect(listJson.stats.filesGenerated).toBe(fileCountBefore);
  });

  it('refuses ZIP download before approval (403)', async () => {
    const res = await fetch(`${baseUrl}/api/analyses/${analysisA._id}/download`, {
      headers: { Authorization: `Bearer ${userA.token}` },
    });
    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.error).toMatch(/approval required/i);
  });

  it('blocks User B from view, generate, edit, approve, and download', async () => {
    const headersB = {
      Authorization: `Bearer ${userB.token}`,
      'Content-Type': 'application/json',
    };

    expect((await fetch(`${baseUrl}/api/analyses/${analysisA._id}`, { headers: headersB })).status).toBe(404);
    expect(
      (await fetch(`${baseUrl}/api/analyses/${analysisA._id}/generate`, { method: 'POST', headers: headersB })).status
    ).toBe(404);
    expect(
      (
        await fetch(`${baseUrl}/api/analyses/${analysisA._id}/files`, {
          method: 'PATCH',
          headers: headersB,
          body: JSON.stringify({ files: [{ path: 'Dockerfile', content: 'FROM alpine' }] }),
        })
      ).status
    ).toBe(404);
    expect(
      (await fetch(`${baseUrl}/api/analyses/${analysisA._id}/approve`, { method: 'POST', headers: headersB })).status
    ).toBe(404);
    expect(
      (await fetch(`${baseUrl}/api/analyses/${analysisA._id}/download`, { headers: headersB })).status
    ).toBe(404);
  });

  it('re-validates on edit, approves, downloads ZIP with exact paths, and resets approval on re-edit', async () => {
    const headersA = {
      Authorization: `Bearer ${userA.token}`,
      'Content-Type': 'application/json',
    };

    // Edit Dockerfile to a wrong port -> validation must flag fail.
    const badEditRes = await fetch(`${baseUrl}/api/analyses/${analysisA._id}/files`, {
      method: 'PATCH',
      headers: headersA,
      body: JSON.stringify({
        files: [
          {
            path: 'Dockerfile',
            content:
              'FROM node:22-alpine\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci --omit=dev\nCOPY . .\nEXPOSE 9999\nCMD ["npm","start"]\n',
          },
        ],
      }),
    });
    const badEditJson = await badEditRes.json();
    expect(badEditRes.status).toBe(200);
    expect(badEditJson.analysis.validationReport.summary.fail).toBeGreaterThanOrEqual(1);
    expect(badEditJson.analysis.generatedFiles.find((f) => f.path === 'Dockerfile').isEdited).toBe(true);

    // Direct API approval MUST be blocked while any validation check is failing.
    const blockedApproveRes = await fetch(`${baseUrl}/api/analyses/${analysisA._id}/approve`, {
      method: 'POST',
      headers: headersA,
    });
    const blockedApproveJson = await blockedApproveRes.json();
    expect(blockedApproveRes.status).toBe(400);
    expect(blockedApproveJson.error).toMatch(/validation check\(s\) are failing/i);

    // Fix Dockerfile port back to 5006 -> validation passes cleanly.
    const goodEditRes = await fetch(`${baseUrl}/api/analyses/${analysisA._id}/files`, {
      method: 'PATCH',
      headers: headersA,
      body: JSON.stringify({
        files: [
          {
            path: 'Dockerfile',
            content:
              'FROM node:22-alpine\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci --omit=dev\nCOPY . .\nEXPOSE 5006\nCMD ["npm","start"]\n',
          },
        ],
      }),
    });
    const goodEditJson = await goodEditRes.json();
    expect(goodEditRes.status).toBe(200);
    expect(goodEditJson.analysis.validationReport.summary.fail).toBe(0);

    // Warnings-only validation (without fail) must STILL allow approval.
    const warnEditRes = await fetch(`${baseUrl}/api/analyses/${analysisA._id}/files`, {
      method: 'PATCH',
      headers: headersA,
      body: JSON.stringify({
        files: [{ path: '.dockerignore', content: 'node_modules/\n.env\n' }],
      }),
    });
    const warnEditJson = await warnEditRes.json();
    expect(warnEditJson.analysis.validationReport.summary.fail).toBe(0);
    expect(warnEditJson.analysis.validationReport.summary.warning).toBeGreaterThanOrEqual(1);

    // Approve -> status becomes approved even with warnings.
    const approveRes = await fetch(`${baseUrl}/api/analyses/${analysisA._id}/approve`, {
      method: 'POST',
      headers: headersA,
    });
    const approveJson = await approveRes.json();
    expect(approveRes.status).toBe(200);
    expect(approveJson.analysis.status).toBe('approved');

    // Download ZIP -> verify exact paths including .github/workflows/ci-cd.yml.
    const zipRes = await fetch(`${baseUrl}/api/analyses/${analysisA._id}/download`, {
      headers: { Authorization: `Bearer ${userA.token}` },
    });
    expect(zipRes.status).toBe(200);
    expect(zipRes.headers.get('content-type')).toContain('application/zip');

    const zipBuffer = Buffer.from(await zipRes.arrayBuffer());
    const zip = new AdmZip(zipBuffer);
    const entryNames = zip.getEntries().map((e) => e.entryName).sort();
    expect(entryNames).toContain('Dockerfile');
    expect(entryNames).toContain('.dockerignore');
    expect(entryNames).toContain('.env.example');
    expect(entryNames).toContain('.github/workflows/ci-cd.yml');

    // Re-edit after approval must reset approval back to waiting_for_approval.
    const postEditRes = await fetch(`${baseUrl}/api/analyses/${analysisA._id}/files`, {
      method: 'PATCH',
      headers: headersA,
      body: JSON.stringify({
        files: [{ path: '.env.example', content: 'PORT=\n# updated comment\n' }],
      }),
    });
    const postEditJson = await postEditRes.json();
    expect(postEditRes.status).toBe(200);
    expect(postEditJson.analysis.status).toBe('waiting_for_approval');
    expect(postEditJson.analysis.approvedAt).toBeNull();

    // Download must be refused again after post-approval edit.
    const lockedAgainRes = await fetch(`${baseUrl}/api/analyses/${analysisA._id}/download`, {
      headers: { Authorization: `Bearer ${userA.token}` },
    });
    expect(lockedAgainRes.status).toBe(403);
  });
});
