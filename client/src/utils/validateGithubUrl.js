export function validateGithubUrl(raw) {
  if (!raw || !raw.trim()) {
    return 'Please enter a public GitHub repository URL.';
  }

  let candidate = raw.trim();
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    return 'Enter a valid URL like https://github.com/owner/repo';
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'github.com' && host !== 'www.github.com') {
    return 'Only github.com repository URLs are supported in the MVP.';
  }

  const parts = parsed.pathname.split('/').filter(Boolean);
  if (parts.length < 2) {
    return 'Include both owner and repository name (github.com/owner/repo).';
  }

  return '';
}
