const REDACTION_RULES = [
  // Multi-line private key blocks first
  {
    label: '[REDACTED_PRIVATE_KEY]',
    regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g,
  },
  // Database connection URIs with embedded username:password
  {
    label: '$1[REDACTED_CREDENTIALS]@',
    regex: /((?:mongodb(?:\+srv)?|postgres(?:ql)?|mysql|redis):\/\/)[^/\s:@]+:[^/\s@]+@/gi,
  },
  // Authorization Bearer tokens
  {
    label: '$1[REDACTED_TOKEN]',
    regex: /(Bearer[ \t]+)[A-Za-z0-9._~+/=-]{12,}/gi,
  },
  // Known provider API key / token prefixes
  {
    label: '[REDACTED_API_KEY]',
    regex: /AIza[0-9A-Za-z_-]{20,}/g,
  },
  {
    label: '[REDACTED_TOKEN]',
    regex: /(?:ghp_[0-9A-Za-z]{20,}|github_pat_[0-9A-Za-z_]{20,}|glpat-[0-9A-Za-z_-]{16,})/g,
  },
  {
    label: '[REDACTED_API_KEY]',
    regex: /\bsk-[0-9A-Za-z_-]{20,}/g,
  },
  {
    label: '[REDACTED_AWS_KEY]',
    regex: /\bAKIA[0-9A-Z]{16}\b/g,
  },
  // Explicit password / secret / token / api_key assignments on a single line
  {
    label: '$1$2[REDACTED]',
    regex:
      /\b([A-Z0-9_]*(?:PASSWORD|PASSWD|PWD|SECRET|API_KEY|ACCESS_TOKEN|AUTH_TOKEN|PRIVATE_KEY|DB_PASS|JWT_SECRET|TOKEN)[A-Z0-9_]*)([ \t]*[:=][ \t]*["']?)([^\s"'`]{4,})/gi,
  },
  // JWT-shaped three-part base64url strings
  {
    label: '[REDACTED_JWT]',
    regex: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
  },
  // Standalone long hex/token-like values (32+ chars of hex or base64-like tokens without spaces/slashes)
  {
    label: '[REDACTED_LONG_TOKEN]',
    regex: /\b(?=[A-Za-z0-9_-]{32,}\b)(?=[A-Za-z0-9_-]*[0-9])(?=[A-Za-z0-9_-]*[A-Za-z])[A-Za-z0-9_-]{32,}\b/g,
  },
];

/**
 * Redacts likely secrets and credentials from pasted error logs BEFORE storage or display.
 */
export function redactSecrets(rawText = '') {
  if (typeof rawText !== 'string' || !rawText) {
    return { redactedText: '', redactionCount: 0 };
  }

  let redactedText = rawText;
  let redactionCount = 0;

  for (const rule of REDACTION_RULES) {
    redactedText = redactedText.replace(rule.regex, (...args) => {
      // Avoid double-counting tokens that already contain [REDACTED.
      if (String(args[0]).includes('[REDACTED')) {
        return args[0];
      }
      redactionCount += 1;
      if (rule.label.includes('$1')) {
        return rule.label
          .replace('$1', args[1] || '')
          .replace('$2', args[2] || '');
      }
      return rule.label;
    });
  }

  return { redactedText, redactionCount };
}
