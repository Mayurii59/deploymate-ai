import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import analysisRoutes from './routes/analysisRoutes.js';
import healthRoutes from './routes/healthRoutes.js';
import troubleshootRoutes from './routes/troubleshootRoutes.js';
import { AppError } from './utils/asyncHandler.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());

  const allowedOrigins = env.clientUrl
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  app.use(
    cors({
      origin(origin, callback) {
        // Allow server-to-server / curl requests without an Origin header.
        if (!origin) {
          return callback(null, true);
        }
        const normalizedOrigin = origin.replace(/\/+$/, '');
        if (allowedOrigins.includes(normalizedOrigin)) {
          return callback(null, true);
        }
        return callback(new AppError('Origin not allowed by CORS.', 403));
      },
      credentials: true,
    })
  );

  // Allow slightly larger payloads exclusively for pasted error logs on /api/troubleshoot.
  app.use('/api/troubleshoot', express.json({ limit: '150kb' }), troubleshootRoutes);
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/analyses', analysisRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
