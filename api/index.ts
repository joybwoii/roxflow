import type { Request, Response } from 'express';
import { createApp } from '../backend/src/app';
import { connectDatabase } from '../backend/src/config/db';
import { ensureUploadDirs } from '../backend/src/services/storage.service';

const app = createApp();
let initialized = false;

export default async function handler(req: Request, res: Response) {
  if (!initialized) {
    ensureUploadDirs();
    await connectDatabase();
    initialized = true;
  }
  return app(req, res);
}
