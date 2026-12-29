import { describe, expect, it } from 'vitest';
import { shouldPollAnalysis } from '../src/utils/analysisPolling.js';

describe('shouldPollAnalysis', () => {
  it('polls while status is queued or running', () => {
    expect(shouldPollAnalysis('queued')).toBe(true);
    expect(shouldPollAnalysis('running')).toBe(true);
  });

  it('stops polling once a final or paused status is reached', () => {
    expect(shouldPollAnalysis('analyzed')).toBe(false);
    expect(shouldPollAnalysis('waiting_for_approval')).toBe(false);
    expect(shouldPollAnalysis('approved')).toBe(false);
    expect(shouldPollAnalysis('failed')).toBe(false);
    expect(shouldPollAnalysis('')).toBe(false);
    expect(shouldPollAnalysis(undefined)).toBe(false);
  });
});
