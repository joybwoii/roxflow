import { createApp } from './app';
import { connectDatabase } from './config/db';
import { env } from './config/env';
import { ensureUploadDirs } from './services/storage.service';

async function start() {
  try {
    ensureUploadDirs();
    await connectDatabase();
    console.log('[ROXFLOW] Connected to MongoDB');

    const app = createApp();
    app.listen(env.port, () => {
      console.log(`[ROXFLOW] Backend server running on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('[ROXFLOW] Failed to start server:', err);
    process.exit(1);
  }
}

start();
