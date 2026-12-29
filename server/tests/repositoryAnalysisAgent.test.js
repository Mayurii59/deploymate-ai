import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/services/githubService.js', () => ({
  getRepoMetadata: vi.fn(),
  getRepoTree: vi.fn(),
  fetchKeyFiles: vi.fn(),
}));

import { runRepositoryAnalysisAgent } from '../src/agents/repositoryAnalysisAgent.js';
import { fetchKeyFiles, getRepoMetadata, getRepoTree } from '../src/services/githubService.js';

describe('runRepositoryAnalysisAgent', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fails clearly when repository is empty', async () => {
    getRepoMetadata.mockResolvedValue({
      owner: 'owner',
      repo: 'empty-repo',
      defaultBranch: 'main',
    });
    getRepoTree.mockResolvedValue([]);

    const result = await runRepositoryAnalysisAgent({
      repoUrl: 'https://github.com/owner/empty-repo',
    });

    expect(result.status).toBe('failed');
    expect(result.error).toMatch(/empty/i);
    expect(fetchKeyFiles).not.toHaveBeenCalled();
  });

  it('propagates 404/private errors cleanly', async () => {
    getRepoMetadata.mockRejectedValue(
      new Error('Repository not found or it is private. Only public GitHub repos are supported.')
    );

    const result = await runRepositoryAnalysisAgent({
      repoUrl: 'https://github.com/owner/private-repo',
    });

    expect(result.status).toBe('failed');
    expect(result.error).toMatch(/not found or it is private/i);
  });

  it('propagates GitHub rate-limit errors cleanly', async () => {
    getRepoMetadata.mockRejectedValue(
      new Error(
        'GitHub API rate limit reached. Wait a few minutes or configure GITHUB_TOKEN in server/.env.'
      )
    );

    const result = await runRepositoryAnalysisAgent({
      repoUrl: 'https://github.com/owner/popular-repo',
    });

    expect(result.status).toBe('failed');
    expect(result.error).toMatch(/rate limit/i);
  });

  it('uses non-main default branch and never returns env-variable values', async () => {
    const fakeSecret = 'super-secret-token-value-98765';
    getRepoMetadata.mockResolvedValue({
      owner: 'acme',
      repo: 'express-api',
      defaultBranch: 'master',
    });
    getRepoTree.mockResolvedValue(['package.json', 'server.js', '.env.example']);
    fetchKeyFiles.mockResolvedValue({
      'package.json': JSON.stringify({
        scripts: { start: 'node server.js' },
        dependencies: { express: '^4.21.0' },
      }),
      'server.js': 'const port = process.env.PORT || 5050; app.listen(port);',
      '.env.example': `PORT=5050\nJWT_SECRET=${fakeSecret}\nMONGODB_URI=mongodb://user:${fakeSecret}@host/db\n`,
    });

    const result = await runRepositoryAnalysisAgent({
      repoUrl: 'https://github.com/acme/express-api',
    });

    expect(result.status).toBe('completed');
    expect(getRepoTree).toHaveBeenCalledWith('acme', 'express-api', 'master');
    expect(fetchKeyFiles).toHaveBeenCalledWith(
      'acme',
      'express-api',
      'master',
      ['package.json', 'server.js', '.env.example']
    );
    expect(result.data.envVariableNames).toEqual(['JWT_SECRET', 'MONGODB_URI', 'PORT']);
    expect(result.data.metadata.defaultBranch).toBe('master');
    expect(result.data.port).toBe(5050);

    // Ensure secret values are not leaked in the structured parsed fields.
    const serializedParsed = JSON.stringify({
      envVariableNames: result.data.envVariableNames,
      detectedStack: result.data.detectedStack,
      buildCommand: result.data.buildCommand,
      startCommand: result.data.startCommand,
      port: result.data.port,
      stackDetails: result.data.stackDetails,
      message: result.message,
    });
    expect(serializedParsed).not.toContain(fakeSecret);
  });
});
