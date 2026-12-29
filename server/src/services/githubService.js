import { env } from '../config/env.js';

const GITHUB_API_BASE = 'https://api.github.com';
const REQUEST_TIMEOUT_MS = 12000;

function buildHeaders() {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'DeployMate-AI/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (env.githubToken) {
    headers.Authorization = `Bearer ${env.githubToken}`;
  }
  return headers;
}

async function githubFetch(path) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response;
  try {
    response = await fetch(`${GITHUB_API_BASE}${path}`, {
      headers: buildHeaders(),
      signal: controller.signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('GitHub API request timed out. Please try again.');
    }
    throw new Error('Could not reach the GitHub API. Check your network connection.');
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 404) {
    throw new Error('Repository not found or it is private. Only public GitHub repos are supported.');
  }
  if (response.status === 403 || response.status === 429) {
    const remaining = response.headers.get('x-ratelimit-remaining');
    if (remaining === '0' || response.status === 429) {
      throw new Error(
        'GitHub API rate limit reached. Wait a few minutes or configure GITHUB_TOKEN in server/.env.'
      );
    }
    throw new Error('Access to this GitHub repository was denied.');
  }
  if (!response.ok) {
    throw new Error(`GitHub API returned an unexpected status (${response.status}).`);
  }

  return response.json();
}

export async function getRepoMetadata(owner, repo) {
  const data = await githubFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`);
  if (data.private) {
    throw new Error('Private repositories are not supported in the MVP.');
  }
  return {
    owner: data.owner?.login || owner,
    repo: data.name || repo,
    defaultBranch: data.default_branch || 'main',
    description: data.description || '',
    language: data.language || '',
    sizeKb: data.size || 0,
  };
}

export async function getRepoTree(owner, repo, branch) {
  const data = await githubFetch(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`
  );
  if (!Array.isArray(data.tree)) {
    return [];
  }
  return data.tree
    .filter((entry) => entry && typeof entry.path === 'string' && entry.type === 'blob')
    .map((entry) => entry.path);
}

export async function getRepoFileText(owner, repo, filePath, ref) {
  try {
    const encodedPath = filePath
      .split('/')
      .map((part) => encodeURIComponent(part))
      .join('/');
    const query = ref ? `?ref=${encodeURIComponent(ref)}` : '';
    const data = await githubFetch(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}${query}`
    );
    if (!data || data.type !== 'file' || !data.content) {
      return null;
    }
    // Skip very large files so repo analysis stays fast and safe.
    if (data.size > 150000) {
      return null;
    }
    return Buffer.from(data.content, 'base64').toString('utf8');
  } catch {
    return null;
  }
}

export async function fetchKeyFiles(owner, repo, branch, filePaths) {
  const candidates = selectKeyFilePaths(filePaths);
  const results = {};

  await Promise.all(
    candidates.map(async (path) => {
      const content = await getRepoFileText(owner, repo, path, branch);
      if (typeof content === 'string') {
        results[path] = content;
      }
    })
  );

  return results;
}

const EXACT_KEY_FILES = new Set([
  'package.json',
  'requirements.txt',
  'pyproject.toml',
  '.env.example',
  'client/package.json',
  'frontend/package.json',
  'server/package.json',
  'backend/package.json',
  'api/package.json',
  'app/main.py',
  'main.py',
  'app.py',
  'src/index.js',
  'src/server.js',
  'src/app.js',
  'index.js',
  'server.js',
  'server/index.js',
  'server/server.js',
  'server/src/server.js',
  'server/src/index.js',
  'backend/index.js',
  'backend/server.js',
  'backend/src/server.js',
  'backend/requirements.txt',
  'backend/main.py',
  'backend/app/main.py',
  'api/requirements.txt',
  'api/main.py',
  'vite.config.js',
  'vite.config.ts',
  'client/vite.config.js',
  'client/vite.config.ts',
  'frontend/vite.config.js',
  'frontend/vite.config.ts',
]);

export function selectKeyFilePaths(filePaths) {
  const selected = new Set();
  for (const filePath of filePaths) {
    if (EXACT_KEY_FILES.has(filePath)) {
      selected.add(filePath);
      continue;
    }
    if (/(^|\/)\.env(\.example|\.sample|\.template)?$/i.test(filePath) && !filePath.endsWith('.env')) {
      selected.add(filePath);
    }
  }
  return Array.from(selected).slice(0, 20);
}
