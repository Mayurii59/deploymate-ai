import { generateStructuredJson } from '../services/aiProvider.js';
import { validateGeneratedFiles } from '../services/validatorService.js';

/**
 * ValidationAgent always runs deterministic checks first.
 * If Gemini is configured, it may optionally polish a brief summary wording
 * without changing any pass/warning/fail status.
 */
export async function runValidationAgent(context) {
  const report = validateGeneratedFiles({
    generatedFiles: context.generatedFiles,
    detectedStack: context.detectedStack,
    port: context.port,
    stackDetails: context.stackDetails || {},
  });

  const { pass, warning, fail } = report.summary;
  let message = `${pass} passed · ${warning} warning · ${fail} failed.`;
  let aiMode = 'demo';

  const aiResult = await generateStructuredJson({
    prompt: [
      'Summarize this DevOps validation report in ONE clear beginner-friendly sentence (max 25 words).',
      'Return JSON: { "summaryLine": "..." }',
      `Stack: ${context.detectedStack}, Port: ${context.port}, Counts: ${JSON.stringify(report.summary)}.`,
      `Issues: ${JSON.stringify(report.items.filter((i) => i.status !== 'pass').map((i) => i.message))}`,
    ].join('\n'),
    validate: (data) => data && typeof data.summaryLine === 'string' && data.summaryLine.trim().length > 0,
  });

  if (aiResult.mode === 'gemini' && aiResult.data?.summaryLine) {
    message = `${pass} passed · ${warning} warning · ${fail} failed — ${aiResult.data.summaryLine.trim()}`;
    aiMode = 'gemini';
  } else if (aiResult.fallbackReason) {
    message = `${message} (${aiResult.fallbackReason})`;
  }

  return {
    status: 'completed',
    message,
    data: {
      validationReport: report,
      aiMode,
    },
  };
}
