const SEGMENT_PATTERN = /^[A-Za-z0-9_.-]+$/;

/**
 * Validates and normalizes a public GitHub repository URL.
 * Accepts only github.com/:owner/:repo URLs to prevent SSRF or unexpected hosts.
 */
export function parseGithubRepoUrl(rawInput) {
  if (typeof rawInput !== 'string' || !rawInput.trim()) {
    return {
      valid: false,
      error: 'Please enter a GitHub repository URL.',
    };
  }

  let candidate = rawInput.trim();
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      valid: false,
      error: 'That does not look like a valid URL. Example: https://github.com/owner/repo',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      valid: false,
      error: 'Only https://github.com repository URLs are supported.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'github.com' && host !== 'www.github.com') {
    return {
      valid: false,
      error: 'Only github.com repository URLs are supported in the MVP.',
    };
  }

  const segments = parsed.pathname.split('/').filter(Boolean);
  if (segments.length < 2) {
    return {
      valid: false,
      error: 'URL must include both repository owner and name (github.com/owner/repo).',
    };
  }

  const owner = segments[0];
  let repo = segments[1].replace(/\.git$/i, '');

  if (!SEGMENT_PATTERN.test(owner) || !SEGMENT_PATTERN.test(repo) || owner === '.' || repo === '.') {
    return {
      valid: false,
      error: 'Repository owner or name contains invalid characters.',
    };
  }

  return {
    valid: true,
    owner,
    repo,
    normalizedUrl: `https://github.com/${owner}/${repo}`,
  };
}
