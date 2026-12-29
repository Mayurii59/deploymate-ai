const HARDCODED_SECRET_PATTERNS = [
  {
    name: 'Google API key',
    regex: /AIza[0-9A-Za-z_-]{20,}/,
  },
  {
    name: 'GitHub token',
    regex: /(?:ghp_[0-9A-Za-z]{20,}|github_pat_[0-9A-Za-z_]{20,})/,
  },
  {
    name: 'OpenAI / generic secret key',
    regex: /\bsk-[0-9A-Za-z_-]{20,}/,
  },
  {
    name: 'AWS access key ID',
    regex: /\bAKIA[0-9A-Z]{16}\b/,
  },
  {
    name: 'Private key block',
    regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  },
  {
    name: 'MongoDB URI with embedded credentials',
    regex: /mongodb(?:\+srv)?:\/\/[^/\s:@]+:[^/\s@]+@/i,
  },
  {
    name: 'Hardcoded secret/password/token assignment',
    // Use horizontal whitespace only so empty entries like "JWT_SECRET=\nNEXT_VAR=" don't false-positive.
    regex:
      /\b(PASSWORD|SECRET|API_KEY|ACCESS_TOKEN|PRIVATE_KEY|JWT_SECRET|DB_PASS)[ \t]*[:=][ \t]*["']?[^\s"'${}]{8,}["']?/i,
  },
];

export function findSecretMatches(text = '') {
  if (!text || typeof text !== 'string') return [];

  const matches = [];
  for (const pattern of HARDCODED_SECRET_PATTERNS) {
    if (pattern.regex.test(text)) {
      matches.push(pattern.name);
    }
  }
  return matches;
}

/**
 * Inspects .env.example lines to guarantee every variable entry contains
 * only a NAME= placeholder with no secret-looking value.
 */
export function findNonEmptyEnvValues(envExampleContent = '') {
  if (!envExampleContent || typeof envExampleContent !== 'string') return [];

  const populated = [];
  for (const line of envExampleContent.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const name = trimmed.slice(0, eqIdx).trim();
    const value = trimmed.slice(eqIdx + 1).trim();
    if (value.length > 0) {
      populated.push(name);
    }
  }
  return populated;
}
