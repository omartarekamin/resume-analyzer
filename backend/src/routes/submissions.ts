import { Router } from 'express';
import { listSubmissions } from '../controllers/submissions.js';
import { requireAuth } from '../middleware/auth.js';

export const submissionsRouter = Router();

submissionsRouter.get('/', requireAuth, listSubmissions);
