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
import { analysisConcurrencyGate, uploadConcurrencyGate } from '../middleware/concurrency.js';
import {
  analyzeDailyRateLimit,
  analyzeHourlyRateLimit,
  uploadIpRateLimit,
  uploadUserRateLimit,
} from '../middleware/rate-limit.js';
import { uploadResume } from '../middleware/upload.js';

export const submissionsRouter = Router();

submissionsRouter.get('/', requireAuth, listSubmissions);
submissionsRouter.post(
  '/',
  requireAuth,
  uploadUserRateLimit,
  uploadIpRateLimit,
  uploadConcurrencyGate,
  uploadResume,
  createSubmission,
);
submissionsRouter.get('/:id', requireAuth, getSubmission);
submissionsRouter.post(
  '/:id/analyze',
  requireAuth,
  analyzeHourlyRateLimit,
  analyzeDailyRateLimit,
  analysisConcurrencyGate,
  analyzeSubmission,
);
submissionsRouter.delete('/:id', requireAuth, deleteSubmission);
submissionsRouter.get('/:id/file', requireAuth, getSubmissionFile);
