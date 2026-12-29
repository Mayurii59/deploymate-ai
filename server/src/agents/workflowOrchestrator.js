import { env } from '../config/env.js';
import { Analysis } from '../models/Analysis.js';
import { runDevOpsGenerationAgent } from './devopsGenerationAgent.js';
import { runExplanationAgent } from './explanationAgent.js';
import {
  markRemainingStepsSkipped,
  markStepCompleted,
  markStepFailed,
  markStepRunning,
} from './plannerAgent.js';
import { runRepositoryAnalysisAgent } from './repositoryAnalysisAgent.js';
import { runValidationAgent } from './validationAgent.js';

/**
 * Shared downstream pipeline: DevOps Generation -> Validation -> Explanation -> Waiting for Approval.
 * Used both by fresh analyses and when resuming an existing Phase 2 "analyzed" record.
 */
async function runGenerationPipeline(analysis, startingSteps) {
  let steps = startingSteps;
  let activeStepKey = 'devops_generation';

  try {
    // Step 2: DevOps Generation (deterministic templates)
    steps = markStepRunning(
      steps,
      'devops_generation',
      'Generating Dockerfile, .dockerignore, .env.example, CI/CD workflow, and Compose where needed...'
    );
    analysis.agentSteps = steps;
    await analysis.save();

    const genResult = await runDevOpsGenerationAgent({
      repoName: analysis.repoName,
      detectedStack: analysis.detectedStack,
      buildCommand: analysis.buildCommand,
      startCommand: analysis.startCommand,
      port: analysis.port,
      envVariableNames: analysis.envVariableNames,
      stackDetails: analysis.stackDetails || {},
    });

    if (genResult.status === 'failed') {
      steps = markStepFailed(steps, 'devops_generation', genResult.error);
      steps = markRemainingStepsSkipped(steps, 'Skipped because DevOps Generation failed.');
      analysis.agentSteps = steps;
      analysis.status = 'failed';
      analysis.errorMessage = genResult.error;
      await analysis.save();
      return;
    }

    steps = markStepCompleted(steps, 'devops_generation', genResult.message);
    analysis.generatedFiles = genResult.data.files;
    analysis.agentSteps = steps;
    await analysis.save();

    // Step 3: Deterministic Validation (+ optional Gemini summary polish)
    activeStepKey = 'validation';
    steps = markStepRunning(
      steps,
      'validation',
      'Running deterministic checks for ports, commands, .env safety, secrets, and YAML validity...'
    );
    analysis.agentSteps = steps;
    await analysis.save();

    const valResult = await runValidationAgent({
      generatedFiles: analysis.generatedFiles,
      detectedStack: analysis.detectedStack,
      port: analysis.port,
      stackDetails: analysis.stackDetails || {},
    });

    steps = markStepCompleted(steps, 'validation', valResult.message);
    analysis.validationReport = valResult.data.validationReport;
    analysis.agentSteps = steps;
    await analysis.save();

    // Step 4: Explanation (+ Gemini enrichment with automatic template fallback)
    activeStepKey = 'explanation';
    steps = markStepRunning(
      steps,
      'explanation',
      'Preparing plain-English summaries and next steps...'
    );
    analysis.agentSteps = steps;
    await analysis.save();

    const expResult = await runExplanationAgent({
      repoOwner: analysis.repoOwner,
      repoName: analysis.repoName,
      detectedStack: analysis.detectedStack,
      port: analysis.port,
      startCommand: analysis.startCommand,
      generatedFiles: analysis.generatedFiles,
      validationReport: analysis.validationReport,
    });

    steps = markStepCompleted(steps, 'explanation', expResult.message);
    analysis.explanation = expResult.data.explanation;
    analysis.aiMode = env.geminiApiKey && expResult.data.aiMode === 'gemini' ? 'gemini' : 'demo';

    // Step 5: Pause at human approval gate before ZIP export
    steps = markStepRunning(
      steps,
      'waiting_for_approval',
      'Review or edit the generated files, check the validation report, then click Approve to unlock ZIP download.'
    );
    analysis.agentSteps = steps;
    analysis.status = 'waiting_for_approval';
    analysis.errorMessage = '';
    analysis.approvedAt = null;
    await analysis.save();
  } catch (err) {
    console.error('[orchestrator] Generation pipeline failure:', err);
    const failedMessage = 'Unexpected error while generating deployment files.';
    steps = markStepFailed(steps, activeStepKey, failedMessage);
    steps = markRemainingStepsSkipped(steps, 'Skipped because an earlier step failed.');
    analysis.agentSteps = steps;
    analysis.status = 'failed';
    analysis.errorMessage = failedMessage;
    await analysis.save();
  }
}

/**
 * Full end-to-end Phase 3 workflow for a brand-new analysis.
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
    analysis.errorMessage = '';
    await analysis.save();

    await runGenerationPipeline(analysis, steps);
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

/**
 * Resumes an existing Phase 2 "analyzed" record directly into DevOps Generation ->
 * Validation -> Explanation -> Waiting for Approval without re-fetching GitHub.
 */
export async function executeResumeGenerationWorkflow(analysisId) {
  const analysis = await Analysis.findById(analysisId);
  if (!analysis) return;

  // Idempotency guard: if already finished or failed, leave it untouched.
  if (['waiting_for_approval', 'approved', 'failed'].includes(analysis.status)) {
    return;
  }

  const steps = analysis.agentSteps.map((s) => (s.toObject ? s.toObject() : { ...s }));
  analysis.status = 'running';
  analysis.errorMessage = '';
  await analysis.save();

  await runGenerationPipeline(analysis, steps);
}

export function startAnalysisWorkflowInBackground(analysisId) {
  setImmediate(() => {
    executeAnalysisWorkflow(analysisId).catch((err) => {
      console.error('[orchestrator] Background run error:', err);
    });
  });
}

export function startResumeGenerationInBackground(analysisId) {
  setImmediate(() => {
    executeResumeGenerationWorkflow(analysisId).catch((err) => {
      console.error('[orchestrator] Background resume error:', err);
    });
  });
}
