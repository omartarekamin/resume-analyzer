import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { AppError } from '../lib/app-error.js';
import { MAX_RESUME_BYTES } from '../services/resume.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_RESUME_BYTES,
    files: 1,
  },
});

const FILE_TOO_LARGE_MESSAGE = 'Resume must be 20 MB or smaller.';
const INVALID_UPLOAD_MESSAGE = 'The upload is invalid. Send one PDF or .docx resume.';

function mapUploadError(error: unknown): AppError {
  if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
    return new AppError(413, 'FILE_TOO_LARGE', FILE_TOO_LARGE_MESSAGE);
  }
  return new AppError(400, 'VALIDATION_ERROR', INVALID_UPLOAD_MESSAGE);
}

export function uploadResume(req: Request, res: Response, next: NextFunction): void {
  upload.single('resume')(req, res, (error: unknown) => {
    if (!error) {
      next();
      return;
    }
    next(mapUploadError(error));
  });
}
