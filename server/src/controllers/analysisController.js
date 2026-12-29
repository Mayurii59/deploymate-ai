import { runPlannerAgent } from '../agents/plannerAgent.js';
import { startAnalysisWorkflowInBackground } from '../agents/workflowOrchestrator.js';
import { env } from '../config/env.js';
import { Analysis } from '../models/Analysis.js';
import { AppError, asyncHandler } from '../utils/asyncHandler.js';
import { parseGithubRepoUrl } from '../utils/githubUrl.js';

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
  const successfulAnalyses = analyses.filter((item) =>
    ['analyzed', 'waiting_for_approval', 'approved'].includes(item.status)
  ).length;
  const filesGenerated = analyses.reduce(
    (sum, item) => sum + (Array.isArray(item.generatedFiles) ? item.generatedFiles.length : 0),
    0
  );

  res.json({
    stats: {
      totalAnalyses,
      successfulAnalyses,
      filesGenerated,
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
