import { env } from '../config/env.js';

export function getHealth(_req, res) {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: env.appVersion,
    aiMode: env.aiMode,
  });
}
