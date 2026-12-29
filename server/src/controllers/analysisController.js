import {
  markStepCompleted,
  markStepRunning,
  runPlannerAgent,
} from '../agents/plannerAgent.js';
import {
  executeResumeGenerationWorkflow,
  startAnalysisWorkflowInBackground,
  startResumeGenerationInBackground,
} from '../agents/workflowOrchestrator.js';
import { env } from '../config/env.js';
import { Analysis } from '../models/Analysis.js';
import { TroubleshootingReport } from '../models/TroubleshootingReport.js';
import { DEMO_MERN_FIXTURE } from '../services/demoFixture.js';
import { validateGeneratedFiles } from '../services/validatorService.js';
import { streamGeneratedFilesZip } from '../services/zipService.js';
import { AppError, asyncHandler } from '../utils/asyncHandler.js';
import { parseGithubRepoUrl } from '../utils/githubUrl.js';

const MAX_FILE_CONTENT_LENGTH = 100000;

export const createAnalysis = asyncHandler(async (req, res) => {
  const parsedUrl = parseGithubRepoUrl(req.body?.repoUrl);
  if (!parsedUrl.valid) {
    throw new AppError(parsedUrl.error, 400);
  }

  const plan = await runPlannerAgent();

  const analysis = await Analysis.create({
    userId: req.user._id,
    repoUrl: parsedUrl.normalizedUrl,
    repoOwner: parsedUrl.owner,
    repoName: parsedUrl.repo,
    aiMode: env.aiMode,
    agentSteps: plan.data.steps,
    status: 'queued',
  });

  startAnalysisWorkflowInBackground(analysis._id);

  res.status(201).json({ analysis });
});

export const listAnalyses = asyncHandler(async (req, res) => {
  const analyses = await Analysis.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .select('-stackDetails')
    .lean();

  const totalAnalyses = analyses.length;
  // Exclude demo analyses from Successful Analyses and Files Generated so portfolio metrics stay honest.
  const nonDemoAnalyses = analyses.filter((item) => !item.isDemo);
  const demoCount = totalAnalyses - nonDemoAnalyses.length;
  const successfulAnalyses = nonDemoAnalyses.filter((item) =>
    ['waiting_for_approval', 'approved'].includes(item.status)
  ).length;
  const filesGenerated = nonDemoAnalyses.reduce(
    (sum, item) => sum + (Array.isArray(item.generatedFiles) ? item.generatedFiles.length : 0),
    0
  );

  res.json({
    stats: {
      totalAnalyses,
      successfulAnalyses,
      filesGenerated,
      demoCount,
    },
    analyses,
  });
});

export const getAnalysisById = asyncHandler(async (req, res) => {
  const analysis = await Analysis.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });

  if (!analysis) {
    throw new AppError('Analysis not found.', 404);
  }

  res.json({ analysis });
});

/**
 * Resumes an existing Phase 2 "analyzed" analysis into Phase 3 generation.
 * Idempotent: repeated clicks on running/ready/approved records return the same
 * analysis without duplicating records or corrupting files.
 */
export const generateForAnalysis = asyncHandler(async (req, res) => {
  const analysis = await Analysis.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });

  if (!analysis) {
    throw new AppError('Analysis not found.', 404);
  }

  if (analysis.detectedStack === 'unsupported' || analysis.status === 'failed') {
    throw new AppError(
      'Cannot generate deployment files for a failed or unsupported repository analysis.',
      400
    );
  }

  // Idempotent return if already running or completed Phase 3.
  if (['running', 'waiting_for_approval', 'approved'].includes(analysis.status)) {
    return res.json({ analysis, started: false });
  }

  if (analysis.status !== 'analyzed') {
    throw new AppError('Analysis is not ready for file generation.', 400);
  }

  analysis.status = 'running';
  await analysis.save();

  startResumeGenerationInBackground(analysis._id);

  return res.status(202).json({ analysis, started: true });
});

/**
 * Saves user-edited generated files, re-runs deterministic validation immediately,
 * and resets approval so edited files must be explicitly re-approved before export.
 */
export const updateAnalysisFiles = asyncHandler(async (req, res) => {
  const incomingFiles = req.body?.files;
  if (!Array.isArray(incomingFiles) || incomingFiles.length === 0) {
    throw new AppError('Please provide at least one file to save.', 400);
  }

  const analysis = await Analysis.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });

  if (!analysis) {
    throw new AppError('Analysis not found.', 404);
  }

  if (!['waiting_for_approval', 'approved'].includes(analysis.status)) {
    throw new AppError('Generated files are not ready for editing yet.', 400);
  }

  const existingByPath = new Map(
    analysis.generatedFiles.map((file) => [file.path, file.toObject ? file.toObject() : { ...file }])
  );

  for (const update of incomingFiles) {
    if (!update || typeof update.path !== 'string' || typeof update.content !== 'string') {
      throw new AppError('Each file update must include valid path and content strings.', 400);
    }
    if (!existingByPath.has(update.path)) {
      throw new AppError(`Cannot modify unknown file path: ${update.path}`, 400);
    }
    if (update.content.length > MAX_FILE_CONTENT_LENGTH) {
      throw new AppError(`File "${update.path}" exceeds the maximum allowed size.`, 413);
    }
    const existing = existingByPath.get(update.path);
    if (existing.content !== update.content) {
      existingByPath.set(update.path, {
        ...existing,
        content: update.content,
        isEdited: true,
      });
    }
  }

  analysis.generatedFiles = Array.from(existingByPath.values());

  // Re-run deterministic validation on the updated files.
  const validationReport = validateGeneratedFiles({
    generatedFiles: analysis.generatedFiles,
    detectedStack: analysis.detectedStack,
    port: analysis.port,
    stackDetails: analysis.stackDetails || {},
  });
  analysis.validationReport = validationReport;

  const { pass, warning, fail } = validationReport.summary;
  let steps = analysis.agentSteps.map((s) => (s.toObject ? s.toObject() : { ...s }));
  steps = markStepCompleted(
    steps,
    'validation',
    `Re-validated after edit: ${pass} passed · ${warning} warning · ${fail} failed.`
  );
  // Any edit requires renewed human approval before ZIP export.
  steps = markStepRunning(
    steps,
    'waiting_for_approval',
    'Files were edited and re-validated. Review the updated checks and click Approve to unlock ZIP download.'
  );
  analysis.agentSteps = steps;
  analysis.status = 'waiting_for_approval';
  analysis.approvedAt = null;

  await analysis.save();

  res.json({ analysis });
});

export const approveAnalysis = asyncHandler(async (req, res) => {
  const analysis = await Analysis.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });

  if (!analysis) {
    throw new AppError('Analysis not found.', 404);
  }

  if (analysis.status === 'approved') {
    return res.json({ analysis });
  }

  if (analysis.status !== 'waiting_for_approval') {
    throw new AppError('Analysis is not ready for approval yet.', 400);
  }

  const failCount =
    analysis.validationReport?.summary?.fail ||
    (analysis.validationReport?.items || []).filter((item) => item.status === 'fail').length;
  if (failCount > 0) {
    throw new AppError(
      `Cannot approve while ${failCount} validation check(s) are failing. Please fix the failed check(s) and revalidate first.`,
      400
    );
  }

  let steps = analysis.agentSteps.map((s) => (s.toObject ? s.toObject() : { ...s }));
  steps = markStepCompleted(
    steps,
    'waiting_for_approval',
    'Approved by user. ZIP archive download is now unlocked.'
  );

  analysis.agentSteps = steps;
  analysis.status = 'approved';
  analysis.approvedAt = new Date();
  await analysis.save();

  return res.json({ analysis });
});

export const downloadAnalysisZip = asyncHandler(async (req, res) => {
  const analysis = await Analysis.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });

  if (!analysis) {
    throw new AppError('Analysis not found.', 404);
  }

  if (analysis.status !== 'approved') {
    throw new AppError(
      'Approval required before download. Please review and approve the generated files first.',
      403
    );
  }

  if (!analysis.generatedFiles || analysis.generatedFiles.length === 0) {
    throw new AppError('No generated files are available to download.', 400);
  }

  return streamGeneratedFilesZip(res, analysis);
});

/**
 * Creates (or reuses) a built-in sample MERN demo analysis routed through the
 * exact same generation -> validation -> explanation -> approval -> ZIP flow.
 */
export const createDemoAnalysis = asyncHandler(async (req, res) => {
  const existing = await Analysis.findOne({
    userId: req.user._id,
    isDemo: true,
  }).sort({ createdAt: -1 });

  if (existing) {
    return res.json({ analysis: existing, reused: true });
  }

  const plan = await runPlannerAgent();
  const steps = markStepCompleted(
    plan.data.steps,
    'repo_analysis',
    'Loaded built-in sample MERN fixture (no external GitHub repository used).'
  );

  const demoAnalysis = await Analysis.create({
    userId: req.user._id,
    isDemo: true,
    aiMode: env.aiMode,
    ...DEMO_MERN_FIXTURE,
    agentSteps: steps,
    status: 'analyzed',
  });

  // Run the shared Phase 3 generation pipeline so the demo uses the exact same flow.
  await executeResumeGenerationWorkflow(demoAnalysis._id);

  const readyDemo = await Analysis.findById(demoAnalysis._id);
  return res.status(201).json({ analysis: readyDemo, reused: false });
});

/**
 * Deletes a user's own analysis and safely unlinks any troubleshooting reports
 * that referenced it so History never displays broken references.
 */
export const deleteAnalysis = asyncHandler(async (req, res) => {
  const analysis = await Analysis.findOneAndDelete({
    _id: req.params.id,
    userId: req.user._id,
  });

  if (!analysis) {
    throw new AppError('Analysis not found.', 404);
  }

  await TroubleshootingReport.updateMany(
    { userId: req.user._id, analysisId: analysis._id },
    { $set: { analysisId: null } }
  );

  res.json({ deleted: true, id: analysis._id.toString() });
});
