import { Analysis } from '../models/Analysis.js';
import {
  markRemainingStepsSkipped,
  markStepCompleted,
  markStepFailed,
  markStepRunning,
} from './plannerAgent.js';
import { runRepositoryAnalysisAgent } from './repositoryAnalysisAgent.js';

/**
 * Orchestrates the planner-executor agent pipeline and persists each step state
 * to MongoDB so the frontend timeline updates smoothly via polling.
 *
 * Phase 2 runs RepositoryAnalysisAgent; Phase 3 plugs in DevOpsGenerationAgent,
 * ValidationAgent, and ExplanationAgent right after it.
 */
export async function executeAnalysisWorkflow(analysisId) {
  const analysis = await Analysis.findById(analysisId);
  if (!analysis) return;

  let steps = analysis.agentSteps.map((s) => (s.toObject ? s.toObject() : { ...s }));

  try {
    // Step 1: Repository Analysis
    analysis.status = 'running';
    steps = markStepRunning(
      steps,
      'repo_analysis',
      'Fetching public repository structure and manifest files from GitHub...'
    );
    analysis.agentSteps = steps;
    await analysis.save();

    const repoResult = await runRepositoryAnalysisAgent({
      repoUrl: analysis.repoUrl,
    });

    if (repoResult.status === 'failed') {
      steps = markStepFailed(steps, 'repo_analysis', repoResult.error);
      steps = markRemainingStepsSkipped(steps, 'Skipped because Repository Analysis failed.');
      analysis.agentSteps = steps;
      analysis.status = 'failed';
      analysis.errorMessage = repoResult.error;
      if (repoResult.data?.detectedStack === 'unsupported') {
        analysis.detectedStack = 'unsupported';
      }
      await analysis.save();
      return;
    }

    const { metadata, detectedStack, buildCommand, startCommand, port, envVariableNames, stackDetails } =
      repoResult.data;

    steps = markStepCompleted(steps, 'repo_analysis', repoResult.message);
    analysis.defaultBranch = metadata.defaultBranch;
    analysis.repoOwner = metadata.owner;
    analysis.repoName = metadata.repo;
    analysis.detectedStack = detectedStack;
    analysis.buildCommand = buildCommand;
    analysis.startCommand = startCommand;
    analysis.port = port;
    analysis.envVariableNames = envVariableNames;
    analysis.stackDetails = stackDetails;
    analysis.agentSteps = steps;
    // Phase 3 will continue from here into DevOps generation, validation & explanation.
    analysis.status = 'analyzed';
    analysis.errorMessage = '';
    await analysis.save();
  } catch (err) {
    console.error('[orchestrator] Unexpected failure:', err);
    const failedMessage = 'Unexpected error while running the analysis workflow.';
    steps = markStepFailed(steps, 'repo_analysis', failedMessage);
    steps = markRemainingStepsSkipped(steps, 'Skipped because Repository Analysis failed.');
    analysis.agentSteps = steps;
    analysis.status = 'failed';
    analysis.errorMessage = failedMessage;
    await analysis.save();
  }
}

export function startAnalysisWorkflowInBackground(analysisId) {
  setImmediate(() => {
    executeAnalysisWorkflow(analysisId).catch((err) => {
      console.error('[orchestrator] Background run error:', err);
    });
  });
}
