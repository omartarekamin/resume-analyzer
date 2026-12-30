import type { Request, Response } from 'express';
import { AppError } from '../lib/app-error.js';
import { listSubmissionsQuerySchema } from '../schemas/submissions.js';
import { listSubmissionsForUser } from '../services/submissions.js';

export async function listSubmissions(req: Request, res: Response): Promise<void> {
  const query = listSubmissionsQuerySchema.parse(req.query);
  const userId: unknown = res.locals.userId;

  if (typeof userId !== 'string' || userId.length === 0) {
    throw new AppError(401, 'UNAUTHORIZED', 'Log in to continue.');
  }

  const data = await listSubmissionsForUser(userId, query);
  res.json({ data });
}
