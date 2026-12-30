import type { Request, Response } from 'express';
import { AppError } from '../lib/app-error.js';
import { deleteAccountForUser } from '../services/account.js';

export async function deleteAccount(_req: Request, res: Response): Promise<void> {
  const userId: unknown = res.locals.userId;

  if (typeof userId !== 'string' || userId.length === 0) {
    throw new AppError(401, 'UNAUTHORIZED', 'Log in to continue.');
  }

  await deleteAccountForUser(userId);
  res.json({ data: { deleted: true } });
}
