import mongoose from 'mongoose';
import { runTroubleshootingAgent } from '../agents/troubleshootingAgent.js';
import { Analysis } from '../models/Analysis.js';
import { TroubleshootingReport } from '../models/TroubleshootingReport.js';
import { AppError, asyncHandler } from '../utils/asyncHandler.js';

export const createTroubleshootingReport = asyncHandler(async (req, res) => {
  const rawLogText = typeof req.body?.logText === 'string' ? req.body.logText.trim() : '';
  const analysisIdRaw = req.body?.analysisId ? String(req.body.analysisId).trim() : null;

  if (rawLogText.length < 10) {
    throw new AppError('Please paste an error log (at least 10 characters).', 400);
  }

  let linkedAnalysis = null;
  if (analysisIdRaw) {
    if (!mongoose.Types.ObjectId.isValid(analysisIdRaw)) {
      throw new AppError('Invalid linked analysis identifier.', 400);
    }
    linkedAnalysis = await Analysis.findOne({
      _id: analysisIdRaw,
      userId: req.user._id,
    });
    if (!linkedAnalysis) {
      throw new AppError('Linked analysis not found.', 404);
    }
  }

  const diagnosis = await runTroubleshootingAgent({
    rawLogText,
    stackContext: linkedAnalysis?.detectedStack || '',
  });

  const report = await TroubleshootingReport.create({
    userId: req.user._id,
    analysisId: linkedAnalysis ? linkedAnalysis._id : null,
    ...diagnosis,
  });

  res.status(201).json({ report });
});

export const listTroubleshootingReports = asyncHandler(async (req, res) => {
  const reports = await TroubleshootingReport.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .populate('analysisId', 'repoOwner repoName detectedStack isDemo')
    .lean();

  res.json({ reports });
});

export const getTroubleshootingReportById = asyncHandler(async (req, res) => {
  const report = await TroubleshootingReport.findOne({
    _id: req.params.id,
    userId: req.user._id,
  }).populate('analysisId', 'repoOwner repoName detectedStack isDemo');

  if (!report) {
    throw new AppError('Troubleshooting report not found.', 404);
  }

  res.json({ report });
});

export const deleteTroubleshootingReport = asyncHandler(async (req, res) => {
  const report = await TroubleshootingReport.findOneAndDelete({
    _id: req.params.id,
    userId: req.user._id,
  });

  if (!report) {
    throw new AppError('Troubleshooting report not found.', 404);
  }

  res.json({ deleted: true, id: report._id.toString() });
});
