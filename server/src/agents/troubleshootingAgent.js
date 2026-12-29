import { generateStructuredJson } from '../services/aiProvider.js';
import { analyzeErrorLog } from '../services/logAnalyzer.js';
import { redactSecrets } from '../utils/logRedactor.js';
import { truncateLog } from '../utils/truncate.js';

/**
 * TroubleshootingAgent redacts likely secrets FIRST, truncates safely,
 * runs deterministic evidence-based rules, and optionally asks Gemini
 * for a secondary note without hiding or altering deterministic findings.
 * Never executes any command from the pasted log.
 */
export async function runTroubleshootingAgent({ rawLogText, stackContext = '' }) {
  const { redactedText, redactionCount } = redactSecrets(rawLogText);
  const { text: safeLogText, wasTruncated } = truncateLog(redactedText);

  const deterministic = analyzeErrorLog(safeLogText);

  let aiMode = 'demo';
  let aiNote = '';

  const aiResult = await generateStructuredJson({
    prompt: [
      'You are a careful DevOps mentor adding ONE brief secondary debugging tip.',
      'Return ONLY valid JSON: { "additionalTip": "string" }',
      `Detected category: ${deterministic.category}`,
      `Deterministic root cause: ${deterministic.rootCause}`,
      stackContext ? `Repository stack: ${stackContext}` : '',
      `Redacted evidence lines:\n${deterministic.evidenceLines.join('\n')}`,
    ]
      .filter(Boolean)
      .join('\n'),
    validate: (data) =>
      data && typeof data.additionalTip === 'string' && data.additionalTip.trim().length > 0,
  });

  if (aiResult.mode === 'gemini' && aiResult.data?.additionalTip) {
    aiMode = 'gemini';
    aiNote = aiResult.data.additionalTip.trim();
  } else if (aiResult.fallbackReason) {
    aiNote = `Template diagnosis active (${aiResult.fallbackReason})`;
  }

  return {
    logText: safeLogText,
    wasTruncated,
    redactedCount: redactionCount,
    aiMode,
    category: deterministic.category,
    title: deterministic.title,
    rootCause: deterministic.rootCause,
    evidenceLines: deterministic.evidenceLines,
    explanation: deterministic.explanation,
    suggestedFix: deterministic.suggestedFix,
    correctedSnippet: deterministic.correctedSnippet,
    verificationStep: deterministic.verificationStep,
    confidence: deterministic.confidence,
    aiNote,
  };
}
