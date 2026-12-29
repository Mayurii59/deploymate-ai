import { env } from '../config/env.js';

const GEMINI_TIMEOUT_MS = 10000;

function extractJsonObject(rawText = '') {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  return JSON.parse(cleaned);
}

/**
 * Clean Gemini REST provider with automatic timeout & demo-mode fallback.
 * Never throws when GEMINI_API_KEY is missing, times out, or returns invalid JSON.
 * Never logs or exposes GEMINI_API_KEY.
 */
export async function generateStructuredJson({ prompt, validate }) {
  if (!env.geminiApiKey) {
    return {
      mode: 'demo',
      fallbackReason: '',
      data: null,
    };
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.geminiModel
  )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        mode: 'demo',
        fallbackReason: `Gemini API returned HTTP ${response.status}; fell back to template engine.`,
        data: null,
      };
    }

    const payload = await response.json();
    const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    if (!text) {
      return {
        mode: 'demo',
        fallbackReason: 'Gemini returned an empty response; fell back to template engine.',
        data: null,
      };
    }

    let parsed;
    try {
      parsed = extractJsonObject(text);
    } catch {
      return {
        mode: 'demo',
        fallbackReason: 'Gemini returned invalid JSON; fell back to template engine.',
        data: null,
      };
    }

    if (typeof validate === 'function' && !validate(parsed)) {
      return {
        mode: 'demo',
        fallbackReason:
          'Gemini response did not match expected schema; fell back to template engine.',
        data: null,
      };
    }

    return {
      mode: 'gemini',
      fallbackReason: '',
      data: parsed,
    };
  } catch (err) {
    const reason =
      err.name === 'AbortError'
        ? 'Gemini API request timed out; fell back to template engine.'
        : 'Gemini API unavailable; fell back to template engine.';
    return {
      mode: 'demo',
      fallbackReason: reason,
      data: null,
    };
  } finally {
    clearTimeout(timer);
  }
}
