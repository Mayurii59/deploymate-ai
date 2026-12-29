import mongoose from 'mongoose';

const agentStepSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
    },
    label: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'running', 'completed', 'failed', 'skipped'],
      default: 'pending',
    },
    message: {
      type: String,
      default: '',
    },
    error: {
      type: String,
      default: '',
    },
    startedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false }
);

const generatedFileSchema = new mongoose.Schema(
  {
    path: {
      type: String,
      required: true,
    },
    language: {
      type: String,
      default: 'text',
    },
    content: {
      type: String,
      required: true,
    },
    explanation: {
      type: String,
      default: '',
    },
    isEdited: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

const validationItemSchema = new mongoose.Schema(
  {
    rule: { type: String, required: true },
    status: {
      type: String,
      enum: ['pass', 'warning', 'fail'],
      required: true,
    },
    file: { type: String, default: '' },
    message: { type: String, required: true },
    explanation: { type: String, default: '' },
  },
  { _id: false }
);

const fileSummarySchema = new mongoose.Schema(
  {
    path: { type: String, required: true },
    summary: { type: String, required: true },
  },
  { _id: false }
);

const analysisSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    repoUrl: {
      type: String,
      required: true,
      trim: true,
    },
    repoOwner: {
      type: String,
      required: true,
      trim: true,
    },
    repoName: {
      type: String,
      required: true,
      trim: true,
    },
    defaultBranch: {
      type: String,
      default: 'main',
    },
    isDemo: {
      type: Boolean,
      default: false,
    },
    aiMode: {
      type: String,
      enum: ['gemini', 'demo'],
      default: 'demo',
    },
    detectedStack: {
      type: String,
      enum: ['react-vite', 'node-express', 'mern', 'python-fastapi', 'unsupported', ''],
      default: '',
    },
    buildCommand: {
      type: String,
      default: '',
    },
    startCommand: {
      type: String,
      default: '',
    },
    port: {
      type: Number,
      default: null,
    },
    // Names only — never store secret values.
    envVariableNames: {
      type: [String],
      default: [],
    },
    stackDetails: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    agentSteps: {
      type: [agentStepSchema],
      default: [],
    },
    generatedFiles: {
      type: [generatedFileSchema],
      default: [],
    },
    validationReport: {
      summary: {
        pass: { type: Number, default: 0 },
        warning: { type: Number, default: 0 },
        fail: { type: Number, default: 0 },
      },
      items: {
        type: [validationItemSchema],
        default: [],
      },
    },
    explanation: {
      summary: { type: String, default: '' },
      fileSummaries: { type: [fileSummarySchema], default: [] },
      nextSteps: { type: [String], default: [] },
    },
    status: {
      type: String,
      enum: ['queued', 'running', 'analyzed', 'waiting_for_approval', 'approved', 'failed'],
      default: 'queued',
    },
    errorMessage: {
      type: String,
      default: '',
    },
    approvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

analysisSchema.index({ userId: 1, createdAt: -1 });

export const Analysis = mongoose.model('Analysis', analysisSchema);
