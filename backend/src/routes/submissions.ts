import { Router } from 'express';
import {
  deleteSubmission,
  getSubmission,
  getSubmissionFile,
  listSubmissions,
} from '../controllers/submissions.js';
import { requireAuth } from '../middleware/auth.js';

export const submissionsRouter = Router();

submissionsRouter.get('/', requireAuth, listSubmissions);
submissionsRouter.get('/:id', requireAuth, getSubmission);
submissionsRouter.delete('/:id', requireAuth, deleteSubmission);
submissionsRouter.get('/:id/file', requireAuth, getSubmissionFile);
