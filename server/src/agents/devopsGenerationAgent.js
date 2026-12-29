import { generateDevOpsFiles } from '../services/templateGenerator.js';

/**
 * DevOpsGenerationAgent always generates deterministic, template-based files
 * so Dockerfiles and CI/CD workflows stay valid regardless of AI availability.
 */
export async function runDevOpsGenerationAgent(context) {
  try {
    const files = generateDevOpsFiles({
      repoName: context.repoName,
      detectedStack: context.detectedStack,
      buildCommand: context.buildCommand,
      startCommand: context.startCommand,
      port: context.port,
      envVariableNames: context.envVariableNames,
      stackDetails: context.stackDetails || {},
    });

    return {
      status: 'completed',
      message: `Generated ${files.length} deployment files (${files.map((f) => f.path).join(', ')}).`,
      data: { files },
    };
  } catch (err) {
    return {
      status: 'failed',
      error: err.message || 'Failed to generate deployment files.',
      data: null,
    };
  }
}
