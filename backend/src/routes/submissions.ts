import { Router } from 'express';
import {
  analyzeSubmission,
  createSubmission,
  deleteSubmission,
  getSubmission,
  getSubmissionFile,
  listSubmissions,
} from '../controllers/submissions.js';
import { requireAuth } from '../middleware/auth.js';
import { analyzeDailyRateLimit, analyzeHourlyRateLimit } from '../middleware/rate-limit.js';
import { uploadResume } from '../middleware/upload.js';

export const submissionsRouter = Router();

submissionsRouter.get('/', requireAuth, listSubmissions);
submissionsRouter.post('/', requireAuth, uploadResume, createSubmission);
submissionsRouter.get('/:id', requireAuth, getSubmission);
submissionsRouter.post(
  '/:id/analyze',
  requireAuth,
  analyzeHourlyRateLimit,
  analyzeDailyRateLimit,
  analyzeSubmission,
);
submissionsRouter.delete('/:id', requireAuth, deleteSubmission);
submissionsRouter.get('/:id/file', requireAuth, getSubmissionFile);
