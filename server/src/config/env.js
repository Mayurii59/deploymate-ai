import dotenv from 'dotenv';

dotenv.config();

const geminiApiKey = (process.env.GEMINI_API_KEY || '').trim();

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/deploymate_ai',
  jwtSecret: process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? '' : 'dev-only-jwt-secret-change-me'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  geminiApiKey,
  geminiModel: (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim(),
  githubToken: (process.env.GITHUB_TOKEN || '').trim(),
  // Demo mode activates automatically when no Gemini key is configured.
  aiMode: geminiApiKey ? 'gemini' : 'demo',
  appVersion: '1.0.0',
};

export function validateRequiredEnv() {
  if (env.nodeEnv === 'production' && !env.jwtSecret) {
    throw new Error('JWT_SECRET must be set in production.');
  }
}
