import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { env, validateRequiredEnv } from './config/env.js';

async function startServer() {
  validateRequiredEnv();
  await connectDB();

  const app = createApp();
  app.listen(env.port, () => {
    console.log(
      `[server] DeployMate AI API running on http://localhost:${env.port} (aiMode: ${env.aiMode})`
    );
  });
}

startServer().catch((err) => {
  console.error('[server] Failed to start:', err.message);
  process.exit(1);
});
