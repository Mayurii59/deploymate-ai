import { describe, expect, it } from 'vitest';
import { parseGithubRepoUrl } from '../src/utils/githubUrl.js';

describe('parseGithubRepoUrl', () => {
  it('accepts a standard public GitHub URL', () => {
    const result = parseGithubRepoUrl('https://github.com/vercel/next.js');
    expect(result).toEqual({
      valid: true,
      owner: 'vercel',
      repo: 'next.js',
      normalizedUrl: 'https://github.com/vercel/next.js',
    });
  });

  it('strips .git suffix and trailing slashes', () => {
    const result = parseGithubRepoUrl('https://github.com/mayuri/deploymate-ai.git/');
    expect(result.valid).toBe(true);
    expect(result.repo).toBe('deploymate-ai');
    expect(result.normalizedUrl).toBe('https://github.com/mayuri/deploymate-ai');
  });

  it('accepts URLs without protocol prefix', () => {
    const result = parseGithubRepoUrl('github.com/expressjs/express');
    expect(result.valid).toBe(true);
    expect(result.owner).toBe('expressjs');
    expect(result.repo).toBe('express');
  });

  it('normalizes extra path segments down to owner/repo', () => {
    const result = parseGithubRepoUrl('https://github.com/facebook/react/tree/main');
    expect(result.valid).toBe(true);
    expect(result.normalizedUrl).toBe('https://github.com/facebook/react');
  });

  it('rejects non-GitHub hosts', () => {
    const result = parseGithubRepoUrl('https://gitlab.com/owner/repo');
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/github\.com/i);
  });

  it('rejects URLs missing the repository name', () => {
    const result = parseGithubRepoUrl('https://github.com/onlyowner');
    expect(result.valid).toBe(false);
  });

  it('rejects empty input', () => {
    expect(parseGithubRepoUrl('').valid).toBe(false);
    expect(parseGithubRepoUrl('   ').valid).toBe(false);
  });
});
