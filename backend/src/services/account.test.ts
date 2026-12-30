import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../lib/app-error.js';

const mocks = vi.hoisted(() => ({
  ensureStorageConfigured: vi.fn(),
  deleteUserObjects: vi.fn(),
  ensureAuthDeletionConfigured: vi.fn(),
  deleteAuthUser: vi.fn(),
  deleteUserRows: vi.fn(),
}));

vi.mock('./storage.js', () => ({
  ensureStorageConfigured: mocks.ensureStorageConfigured,
  deleteUserObjects: mocks.deleteUserObjects,
}));

vi.mock('./neon-auth.js', () => ({
  ensureAuthDeletionConfigured: mocks.ensureAuthDeletionConfigured,
  deleteAuthUser: mocks.deleteAuthUser,
}));

vi.mock('../db/account.js', () => ({
  deleteUserRows: mocks.deleteUserRows,
}));

import { deleteAccountForUser } from './account.js';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.deleteUserObjects.mockResolvedValue(undefined);
  mocks.deleteUserRows.mockResolvedValue(undefined);
  mocks.deleteAuthUser.mockResolvedValue(undefined);
});

describe('deleteAccountForUser', () => {
  it('deletes objects, then database rows, then the auth user', async () => {
    const calls: string[] = [];
    mocks.deleteUserObjects.mockImplementation(() => {
      calls.push('objects');
      return Promise.resolve();
    });
    mocks.deleteUserRows.mockImplementation(() => {
      calls.push('rows');
      return Promise.resolve();
    });
    mocks.deleteAuthUser.mockImplementation(() => {
      calls.push('auth');
      return Promise.resolve();
    });

    await deleteAccountForUser('user-1');

    expect(mocks.ensureStorageConfigured).toHaveBeenCalledOnce();
    expect(mocks.ensureAuthDeletionConfigured).toHaveBeenCalledOnce();
    expect(calls).toEqual(['objects', 'rows', 'auth']);
    expect(mocks.deleteUserObjects).toHaveBeenCalledWith('user-1');
    expect(mocks.deleteUserRows).toHaveBeenCalledWith('user-1');
    expect(mocks.deleteAuthUser).toHaveBeenCalledWith('user-1');
  });

  it('stops before deleting rows when object deletion fails', async () => {
    const error = new AppError(500, 'INTERNAL_ERROR', 'Could not delete your account. Try again.');
    mocks.deleteUserObjects.mockRejectedValue(error);

    await expect(deleteAccountForUser('user-1')).rejects.toBe(error);
    expect(mocks.deleteUserRows).not.toHaveBeenCalled();
    expect(mocks.deleteAuthUser).not.toHaveBeenCalled();
  });

  it('stops before deleting the auth user when database deletion fails', async () => {
    const error = new AppError(500, 'INTERNAL_ERROR', 'Database failed.');
    mocks.deleteUserRows.mockRejectedValue(error);

    await expect(deleteAccountForUser('user-1')).rejects.toBe(error);
    expect(mocks.deleteAuthUser).not.toHaveBeenCalled();
  });

  it('wraps unexpected errors and stops before any deletion when config is missing', async () => {
    mocks.deleteUserRows.mockRejectedValue(new Error('boom'));
    await expect(deleteAccountForUser('user-1')).rejects.toMatchObject({
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'Could not delete your account. Try again.',
    });

    vi.clearAllMocks();
    mocks.ensureAuthDeletionConfigured.mockImplementation(() => {
      throw new AppError(500, 'INTERNAL_ERROR', 'Account deletion is not configured.');
    });
    await expect(deleteAccountForUser('user-1')).rejects.toMatchObject({
      message: 'Account deletion is not configured.',
    });
    expect(mocks.deleteUserObjects).not.toHaveBeenCalled();
  });
});
