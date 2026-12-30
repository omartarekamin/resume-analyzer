import { Router } from 'express';
import { getSubmissionFile, listSubmissions } from '../controllers/submissions.js';
import { requireAuth } from '../middleware/auth.js';

export const submissionsRouter = Router();

submissionsRouter.get('/', requireAuth, listSubmissions);
submissionsRouter.get('/:id/file', requireAuth, getSubmissionFile);
