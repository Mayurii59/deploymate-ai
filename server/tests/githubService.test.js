import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getRepoFileText,
  getRepoMetadata,
  getRepoTree,
  selectKeyFilePaths,
} from '../src/services/githubService.js';

function mockResponse({ ok = true, status = 200, headers = {}, body = {} }) {
  return {
    ok,
    status,
    headers: {
      get: (name) => headers[name.toLowerCase()] ?? null,
    },
    json: async () => body,
  };
}

describe('githubService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns a clear message for 404 or private repositories', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockResponse({ ok: false, status: 404 })));

    await expect(getRepoMetadata('owner', 'missing-or-private')).rejects.toThrow(
      /not found or it is private/i
    );
  });

  it('rejects metadata flagged as private even with HTTP 200', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(mockResponse({ body: { private: true, name: 'secret-repo' } }))
    );

    await expect(getRepoMetadata('owner', 'secret-repo')).rejects.toThrow(/private repositories/i);
  });

  it('handles GitHub 403 rate-limit exhaustion with retry and GITHUB_TOKEN guidance', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        mockResponse({
          ok: false,
          status: 403,
          headers: { 'x-ratelimit-remaining': '0' },
        })
      )
    );

    await expect(getRepoMetadata('owner', 'repo')).rejects.toThrow(/rate limit.*GITHUB_TOKEN/i);
  });

  it('handles GitHub 429 rate-limit response cleanly', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockResponse({ ok: false, status: 429 })));

    await expect(getRepoMetadata('owner', 'repo')).rejects.toThrow(/rate limit.*GITHUB_TOKEN/i);
  });

  it('preserves and uses non-main default branches (e.g. master / develop)', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        mockResponse({
          body: {
            owner: { login: 'acme' },
            name: 'api-app',
            default_branch: 'develop',
            private: false,
          },
        })
      )
      .mockResolvedValueOnce(
        mockResponse({
          body: {
            tree: [{ path: 'package.json', type: 'blob' }],
          },
        })
      )
      .mockResolvedValueOnce(
        mockResponse({
          body: {
            type: 'file',
            size: 20,
            content: Buffer.from('{"name":"api-app"}').toString('base64'),
          },
        })
      );

    vi.stubGlobal('fetch', fetchMock);

    const meta = await getRepoMetadata('acme', 'api-app');
    expect(meta.defaultBranch).toBe('develop');

    const tree = await getRepoTree('acme', 'api-app', meta.defaultBranch);
    expect(tree).toEqual(['package.json']);
    expect(fetchMock.mock.calls[1][0]).toContain('/git/trees/develop?recursive=1');

    const content = await getRepoFileText('acme', 'api-app', 'package.json', meta.defaultBranch);
    expect(content).toBe('{"name":"api-app"}');
    expect(fetchMock.mock.calls[2][0]).toContain('?ref=develop');
  });

  it('never selects .env secret files while still reading .env.example', () => {
    const selected = selectKeyFilePaths([
      '.env',
      '.env.local',
      'server/.env',
      '.env.example',
      'server/.env.example',
      'package.json',
    ]);

    expect(selected).toContain('.env.example');
    expect(selected).toContain('server/.env.example');
    expect(selected).toContain('package.json');
    expect(selected).not.toContain('.env');
    expect(selected).not.toContain('.env.local');
    expect(selected).not.toContain('server/.env');
  });
});
