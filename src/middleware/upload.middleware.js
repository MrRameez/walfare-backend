
import multer from 'multer';
import path from 'path';
import { ApiError } from '../utils/ApiError.js';

const allowedExt = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
]);

const allowedMime = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const uploadImage = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },

  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();

    if (
      !allowedExt.has(ext) ||
      !allowedMime.has(file.mimetype)
    ) {
      return cb(
        new ApiError(
          400,
          'Only JPEG, PNG, and WebP images are allowed'
        )
      );
    }

    cb(null, true);
  },
});
