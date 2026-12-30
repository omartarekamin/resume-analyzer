import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../config/env.js';
import { AppError } from '../lib/app-error.js';

vi.mock('../config/env.js', () => ({
  env: {
    NEON_API_KEY: 'neon-api-key',
    NEON_PROJECT_ID: 'project-1',
    NEON_BRANCH_ID: 'branch-1',
  },
}));

import { deleteAuthUser, ensureAuthDeletionConfigured } from './neon-auth.js';

const ORIGINAL_API_KEY = env.NEON_API_KEY;

beforeEach(() => {
  vi.clearAllMocks();
  env.NEON_API_KEY = ORIGINAL_API_KEY;
});

afterEach(() => {
  env.NEON_API_KEY = ORIGINAL_API_KEY;
  vi.unstubAllGlobals();
});

describe('deleteAuthUser', () => {
  it('deletes the user through the Neon API', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await deleteAuthUser('user-1');

    expect(fetchMock).toHaveBeenCalledWith(
      'https://console.neon.tech/api/v2/projects/project-1/branches/branch-1/auth/users/user-1',
      expect.objectContaining({
        method: 'DELETE',
        headers: {
          Accept: 'application/json',
          Authorization: 'Bearer neon-api-key',
        },
      }),
    );
  });

  it('treats an already deleted user as success and rejects other failures', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 500 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(deleteAuthUser('user-1')).resolves.toBeUndefined();
    await expect(deleteAuthUser('user-1')).rejects.toMatchObject({
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'Could not delete your account. Try again.',
    });
  });

  it('wraps network failures and rejects missing configuration', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('timeout'));
    vi.stubGlobal('fetch', fetchMock);

    await expect(deleteAuthUser('user-1')).rejects.toBeInstanceOf(AppError);

    env.NEON_API_KEY = undefined;
    expect(() => ensureAuthDeletionConfigured()).toThrow('Account deletion is not configured.');
  });
});
