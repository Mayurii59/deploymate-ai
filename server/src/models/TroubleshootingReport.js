import mongoose from 'mongoose';

const troubleshootingReportSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    analysisId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Analysis',
      default: null,
    },
    // Always stored redacted and truncated — never raw secrets.
    logText: {
      type: String,
      required: true,
    },
    wasTruncated: {
      type: Boolean,
      default: false,
    },
    redactedCount: {
      type: Number,
      default: 0,
    },
    aiMode: {
      type: String,
      enum: ['gemini', 'demo'],
      default: 'demo',
    },
    category: {
      type: String,
      required: true,
    },
    title: {
      type: String,
      required: true,
    },
    rootCause: {
      type: String,
      required: true,
    },
    evidenceLines: {
      type: [String],
      default: [],
    },
    explanation: {
      type: String,
      default: '',
    },
    suggestedFix: {
      type: String,
      required: true,
    },
    correctedSnippet: {
      type: String,
      default: '',
    },
    verificationStep: {
      type: String,
      default: '',
    },
    confidence: {
      type: String,
      enum: ['high', 'medium', 'low'],
      default: 'medium',
    },
    aiNote: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

troubleshootingReportSchema.index({ userId: 1, createdAt: -1 });

export const TroubleshootingReport = mongoose.model(
  'TroubleshootingReport',
  troubleshootingReportSchema
);
