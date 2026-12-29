import { afterEach, describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';
import { generateStructuredJson } from '../src/services/aiProvider.js';

describe('aiProvider fallback behavior', () => {
  const originalKey = env.geminiApiKey;

  afterEach(() => {
    env.geminiApiKey = originalKey;
    vi.restoreAllMocks();
  });

  it('returns demo mode immediately when GEMINI_API_KEY is not configured', async () => {
    env.geminiApiKey = '';
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const result = await generateStructuredJson({ prompt: 'test prompt' });
    expect(result.mode).toBe('demo');
    expect(result.data).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('falls back cleanly to demo mode when Gemini API fails or returns HTTP 503', async () => {
    env.geminiApiKey = 'synthetic-test-key-only';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
      })
    );

    const result = await generateStructuredJson({ prompt: 'test prompt' });
    expect(result.mode).toBe('demo');
    expect(result.fallbackReason).toMatch(/HTTP 503/i);
  });

  it('falls back cleanly to demo mode when Gemini returns invalid JSON', async () => {
    env.geminiApiKey = 'synthetic-test-key-only';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: 'not valid json {{{' }] } }],
        }),
      })
    );

    const result = await generateStructuredJson({ prompt: 'test prompt' });
    expect(result.mode).toBe('demo');
    expect(result.fallbackReason).toMatch(/invalid JSON/i);
  });

  it('accepts valid structured JSON from Gemini when configured', async () => {
    env.geminiApiKey = 'synthetic-test-key-only';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [{ text: '{"summary":"Clear explanation","fileSummaries":[],"nextSteps":["Review"]}' }],
              },
            },
          ],
        }),
      })
    );

    const result = await generateStructuredJson({
      prompt: 'test prompt',
      validate: (d) => typeof d.summary === 'string' && Array.isArray(d.nextSteps),
    });
    expect(result.mode).toBe('gemini');
    expect(result.data.summary).toBe('Clear explanation');
  });
});
