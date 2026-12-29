import { describe, expect, it } from 'vitest';
import { redactSecrets } from '../src/utils/logRedactor.js';

describe('logRedactor', () => {
  it('redacts API keys, bearer tokens, GitHub tokens, DB URIs, passwords, private keys, and long tokens', () => {
    const fakeGoogleKey = ['AIza', 'SyFakeKeyValue1234567890abcdef'].join('');
    const fakeSkKey = ['sk', 'proj', '1234567890abcdefghijklmnop'].join('-');
    const fakeGhToken = ['ghp', '1234567890abcdefghijklmnop'].join('_');
    const fakeLongToken = '9f8e7d6c5b4a3210fedcba9876543210abcd';
    const fakePrivKey = ['-----BEGIN PRIVATE KEY-----', 'secretkeybodyline', '-----END PRIVATE KEY-----'].join('\n');
    const fakeMongoCreds = 'sampleuser:samplepass123';

    const raw = [
      `Error with key ${fakeGoogleKey}`,
      `OpenAI fail ${fakeSkKey}`,
      `GitHub token ${fakeGhToken}`,
      `Authorization: Bearer mySuperBearerTokenValue12345`,
      `mongodb+srv://${fakeMongoCreds}@cluster0.example.mongodb.net/app`,
      `DB_PASSWORD=myPlainPassword99`,
      `token=${fakeLongToken}`,
      fakePrivKey,
    ].join('\n');

    const { redactedText, redactionCount } = redactSecrets(raw);

    expect(redactionCount).toBeGreaterThanOrEqual(7);
    expect(redactedText).not.toContain(fakeGoogleKey);
    expect(redactedText).not.toContain(fakeSkKey);
    expect(redactedText).not.toContain(fakeGhToken);
    expect(redactedText).not.toContain('mySuperBearerTokenValue12345');
    expect(redactedText).not.toContain(fakeMongoCreds);
    expect(redactedText).not.toContain('myPlainPassword99');
    expect(redactedText).not.toContain(fakeLongToken);
    expect(redactedText).not.toContain('secretkeybodyline');
  });

  it('leaves normal error logs intact without unnecessary redaction', () => {
    const clean = 'Error: listen EADDRINUSE: address already in use :::5000';
    const { redactedText, redactionCount } = redactSecrets(clean);
    expect(redactedText).toBe(clean);
    expect(redactionCount).toBe(0);
  });
});
