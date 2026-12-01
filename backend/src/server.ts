import { createApp } from './app';
import { connectDatabase, disconnectDatabase } from './config/db';
import { env } from './config/env';
import { ensureUploadDirs } from './services/storage.service';

async function start() {
  try {
    ensureUploadDirs();
    await connectDatabase();
    console.log('[ROXFLOW] Connected to MongoDB');

    const app = createApp();
    const server = app.listen(env.port, () => {
      console.log(`[ROXFLOW] Backend server running on http://localhost:${env.port}`);
    });

    const shutdown = async (signal: string) => {
      console.log(`[ROXFLOW] ${signal} received, shutting down gracefully...`);
      server.close(async () => {
        await disconnectDatabase();
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (err) {
    console.error('[ROXFLOW] Failed to start server:', err);
    process.exit(1);
  }
}

start();
