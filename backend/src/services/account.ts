import { deleteUserRows } from '../db/account.js';
import { AppError } from '../lib/app-error.js';
import { deleteAuthUser, ensureAuthDeletionConfigured } from './neon-auth.js';
import { deleteUserObjects, ensureStorageConfigured } from './storage.js';

const ACCOUNT_DELETE_ERROR = 'Could not delete your account. Try again.';

export async function deleteAccountForUser(userId: string): Promise<void> {
  ensureStorageConfigured();
  ensureAuthDeletionConfigured();

  try {
    await deleteUserObjects(userId);
    await deleteUserRows(userId);
    await deleteAuthUser(userId);
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(500, 'INTERNAL_ERROR', ACCOUNT_DELETE_ERROR);
  }
}
