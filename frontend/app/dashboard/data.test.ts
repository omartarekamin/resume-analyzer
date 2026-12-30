import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SubmissionsListResponse } from '@/lib/schemas';

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  token: vi.fn(),
  listSubmissions: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock('@/lib/auth/server', () => ({
  auth: { getSession: mocks.getSession, token: mocks.token },
}));

vi.mock('@/lib/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-client')>();
  return { ...actual, listSubmissions: mocks.listSubmissions };
});

vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));

import { ApiError } from '@/lib/api-client';
import { loadDashboardData } from './data';

const RESULT: SubmissionsListResponse = {
  data: {
    items: [],
    pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
  },
};

class RedirectSignal extends Error {
  constructor() {
    super('NEXT_REDIRECT');
  }
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.redirect.mockImplementation(() => {
    throw new RedirectSignal();
  });
  mocks.getSession.mockResolvedValue({
    data: {
      session: { token: 'opaque-session-token' },
      user: { name: 'Omar Tarek', email: 'user@example.com' },
    },
  });
  mocks.token.mockResolvedValue({ data: { token: 'jwt-token' }, error: null });
  mocks.listSubmissions.mockResolvedValue(RESULT);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('loadDashboardData', () => {
  it('fetches the list with the server JWT rather than the opaque session token', async () => {
    const result = await loadDashboardData({ q: 'Northwind', page: 2 });

    expect(mocks.listSubmissions).toHaveBeenCalledWith({
      token: 'jwt-token',
      q: 'Northwind',
      page: 2,
    });
    expect(result).toEqual({ displayName: 'Omar Tarek', result: RESULT, error: null });
  });

  it('falls back to the email when the user has no name', async () => {
    mocks.getSession.mockResolvedValue({
      data: {
        session: { token: 'opaque-session-token' },
        user: { name: '  ', email: 'user@example.com' },
      },
    });

    const result = await loadDashboardData({ q: '', page: 1 });

    expect(result.displayName).toBe('user@example.com');
  });

  it('redirects to login when there is no session', async () => {
    mocks.getSession.mockResolvedValue({ data: null });
    mocks.token.mockResolvedValue({ data: null, error: { code: 'UNAUTHORIZED' } });

    await expect(loadDashboardData({ q: '', page: 1 })).rejects.toThrow('NEXT_REDIRECT');
    expect(mocks.redirect).toHaveBeenCalledWith('/login');
    expect(mocks.listSubmissions).not.toHaveBeenCalled();
  });

  it('redirects to login when the JWT cannot be minted', async () => {
    mocks.token.mockResolvedValue({ data: null, error: { code: 'UNAUTHORIZED' } });

    await expect(loadDashboardData({ q: '', page: 1 })).rejects.toThrow('NEXT_REDIRECT');
    expect(mocks.redirect).toHaveBeenCalledWith('/login');
    expect(mocks.listSubmissions).not.toHaveBeenCalled();
  });

  it('redirects to login when the backend rejects the token', async () => {
    mocks.listSubmissions.mockRejectedValue(new ApiError(401, 'UNAUTHORIZED', 'Expired.'));

    await expect(loadDashboardData({ q: '', page: 1 })).rejects.toThrow('NEXT_REDIRECT');
    expect(mocks.redirect).toHaveBeenCalledWith('/login');
  });

  it('returns API error messages to the view', async () => {
    mocks.listSubmissions.mockRejectedValue(
      new ApiError(429, 'RATE_LIMITED', 'Too many requests.'),
    );

    await expect(loadDashboardData({ q: '', page: 1 })).resolves.toMatchObject({
      result: null,
      error: 'Too many requests.',
    });
  });

  it('uses a generic message for unexpected failures', async () => {
    mocks.listSubmissions.mockRejectedValue(new Error('network down'));

    await expect(loadDashboardData({ q: '', page: 1 })).resolves.toMatchObject({
      result: null,
      error: 'Could not load submissions. Try again.',
    });
  });
});
