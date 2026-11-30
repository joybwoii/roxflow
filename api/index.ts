import type { Request, Response } from 'express';
import { createApp } from '../backend/src/app';
import { connectDatabase } from '../backend/src/config/db';
import { ensureUploadDirs } from '../backend/src/services/storage.service';

const app = createApp();
let uploadDirsReady = false;

export default function handler(req: Request, res: Response) {
  if (!uploadDirsReady) {
    try {
      ensureUploadDirs();
    } catch {
      // Ignore read-only fs errors in serverless
    }
    uploadDirsReady = true;
  }

  // Health check responds immediately without waiting for DB cold start
  if (req.url === '/api/health' || req.url === '/') {
    return app(req, res);
  }

  connectDatabase()
    .then(() => {
      app(req, res);
    })
    .catch((err: unknown) => {
      const message = err instanceof Error ? err.message : 'Database connection failed';
      console.error('[Vercel API] DB connection error:', message);
      res.status(503).json({
        message: 'Database connection unavailable. Check MONGODB_URI and MongoDB Atlas Network Access.',
        error: message,
      });
    });
}
