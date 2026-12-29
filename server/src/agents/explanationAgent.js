import { generateStructuredJson } from '../services/aiProvider.js';
import { buildTemplateExplanation } from '../services/templateGenerator.js';

/**
 * ExplanationAgent produces a beginner-friendly summary of what was generated
 * and what the user should do next. Falls back cleanly to deterministic templates
 * whenever GEMINI_API_KEY is absent, times out, or returns invalid output.
 */
export async function runExplanationAgent(context) {
  const templateExplanation = buildTemplateExplanation({
    repoOwner: context.repoOwner,
    repoName: context.repoName,
    detectedStack: context.detectedStack,
    port: context.port,
    generatedFiles: context.generatedFiles,
  });

  const aiResult = await generateStructuredJson({
    prompt: [
      'You are a helpful DevOps mentor explaining generated deployment files to a student.',
      'Return ONLY valid JSON with this exact shape:',
      '{ "summary": "string", "fileSummaries": [{ "path": "string", "summary": "string" }], "nextSteps": ["string"] }',
      `Repository: ${context.repoOwner}/${context.repoName}`,
      `Stack: ${context.detectedStack}, Port: ${context.port}, Start: ${context.startCommand}`,
      `Files: ${JSON.stringify((context.generatedFiles || []).map((f) => ({ path: f.path, purpose: f.explanation })))}`,
      `Validation summary: ${JSON.stringify(context.validationReport?.summary || {})}`,
    ].join('\n'),
    validate: (data) =>
      data &&
      typeof data.summary === 'string' &&
      Array.isArray(data.fileSummaries) &&
      Array.isArray(data.nextSteps) &&
      data.nextSteps.length > 0,
  });

  if (aiResult.mode === 'gemini' && aiResult.data) {
    return {
      status: 'completed',
      message: 'Plain-English explanation enhanced with Gemini AI.',
      data: {
        explanation: {
          summary: aiResult.data.summary.trim(),
          fileSummaries: aiResult.data.fileSummaries.map((item) => ({
            path: String(item.path || ''),
            summary: String(item.summary || ''),
          })),
          nextSteps: aiResult.data.nextSteps.map((step) => String(step)),
        },
        aiMode: 'gemini',
      },
    };
  }

  const fallbackNote = aiResult.fallbackReason
    ? `Template explanation ready (${aiResult.fallbackReason})`
    : 'Plain-English explanation generated with template engine (demo mode).';

  return {
    status: 'completed',
    message: fallbackNote,
    data: {
      explanation: templateExplanation,
      aiMode: 'demo',
    },
  };
}
