import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { env } from '../config/env';

if (env.cloudinary.isConfigured) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
  });
}

// Ensure local upload directories exist
export function ensureUploadDirs(): void {
  if (!fs.existsSync(env.uploadDir)) {
    fs.mkdirSync(env.uploadDir, { recursive: true });
  }
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/quicktime',
  'application/pdf',
]);

export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB max
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new Error('Unsupported file type. Allowed: images, mp4/mov videos, PDF.'));
      return;
    }
    cb(null, true);
  },
});

export interface UploadedFileResult {
  url: string;
  filename: string;
  mimetype: string;
  size: number;
  storage: 'cloudinary' | 'local';
}

export async function saveUploadedFile(
  file: Express.Multer.File,
  folder = 'general'
): Promise<UploadedFileResult> {
  const safeName = `${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`;

  if (env.cloudinary.isConfigured) {
    const resourceType =
      file.mimetype === 'application/pdf'
        ? 'raw'
        : file.mimetype.startsWith('video/')
          ? 'video'
          : 'image';

    const result = await new Promise<{ secure_url: string }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: `roxflow/${folder}`,
          public_id: safeName,
          resource_type: resourceType,
          type: 'authenticated',
        },
        (error, res) => {
          if (error || !res) reject(error || new Error('Cloudinary upload failed'));
          else resolve(res);
        }
      );
      stream.end(file.buffer);
    });

    return {
      url: result.secure_url,
      filename: safeName,
      mimetype: file.mimetype,
      size: file.size,
      storage: 'cloudinary',
    };
  }

  // Local protected storage fallback
  ensureUploadDirs();
  const folderPath = path.join(env.uploadDir, folder);
  if (!fs.existsSync(folderPath)) {
    fs.mkdirSync(folderPath, { recursive: true });
  }
  const fullPath = path.join(folderPath, safeName);
  fs.writeFileSync(fullPath, file.buffer);

  return {
    url: `/api/files/${folder}/${safeName}`,
    filename: safeName,
    mimetype: file.mimetype,
    size: file.size,
    storage: 'local',
  };
}
