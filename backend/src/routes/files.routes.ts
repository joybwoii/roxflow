import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { env } from '../config/env';
import { authenticate } from '../middleware/auth';
import { saveUploadedFile, uploadMiddleware } from '../services/storage.service';

const router = Router();

router.post(
  '/upload',
  authenticate,
  uploadMiddleware.single('file'),
  async (req, res, next) => {
    try {
      if (!req.file) {
        res.status(400).json({ message: 'No file provided' });
        return;
      }

      const folder = String(req.body.folder || 'general').replace(/[^a-zA-Z0-9_-]/g, '');
      const result = await saveUploadedFile(req.file, folder || 'general');
      res.status(201).json({ file: result });
    } catch (err) {
      next(err);
    }
  }
);

// Protected file download/view endpoint for local storage
router.get('/:folder/:filename', authenticate, (req, res) => {
  const folder = String(req.params.folder).replace(/[^a-zA-Z0-9_-]/g, '');
  const filename = path.basename(String(req.params.filename));
  const filePath = path.join(env.uploadDir, folder, filename);

  if (!fs.existsSync(filePath)) {
    res.status(404).json({ message: 'File not found' });
    return;
  }

  res.sendFile(filePath);
});

export default router;
