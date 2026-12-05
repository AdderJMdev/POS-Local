import multer from 'multer';
import { env } from '../config/env.js';

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxUploadBytes,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
    if (!allowed.includes(String(file.mimetype || '').toLowerCase())) {
      const err = new Error('Solo se permiten imágenes PNG, JPEG, WEBP o GIF.');
      err.status = 400;
      return cb(err);
    }
    cb(null, true);
  },
});
