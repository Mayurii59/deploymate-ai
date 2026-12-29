import { describe, expect, it } from 'vitest';
import { filterAnalyses } from '../src/utils/historyFilters.js';

const SAMPLE = [
  { repoOwner: 'heroku', repoName: 'node-js-getting-started', status: 'approved' },
  { repoOwner: 'Mayurii59', repoName: 'Music-Player', status: 'waiting_for_approval' },
  { repoOwner: 'expressjs', repoName: 'express', status: 'failed' },
];

describe('filterAnalyses', () => {
  it('filters by repository name case-insensitively', () => {
    const result = filterAnalyses(SAMPLE, { query: 'music', status: 'all' });
    expect(result).toHaveLength(1);
    expect(result[0].repoName).toBe('Music-Player');
  });

  it('filters by status', () => {
    const result = filterAnalyses(SAMPLE, { query: '', status: 'failed' });
    expect(result).toHaveLength(1);
    expect(result[0].repoName).toBe('express');
  });

  it('combines search query and status filter', () => {
    expect(filterAnalyses(SAMPLE, { query: 'node', status: 'approved' })).toHaveLength(1);
    expect(filterAnalyses(SAMPLE, { query: 'node', status: 'failed' })).toHaveLength(0);
  });
});
