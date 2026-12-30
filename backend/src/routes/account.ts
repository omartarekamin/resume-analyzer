import { Router } from 'express';
import { deleteAccount } from '../controllers/account.js';
import { requireAuth } from '../middleware/auth.js';

export const accountRouter = Router();

accountRouter.delete('/', requireAuth, deleteAccount);
