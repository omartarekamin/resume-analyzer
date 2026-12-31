import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SubmissionDetail } from '@/lib/schemas';

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  token: vi.fn(),
  getSubmission: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock('@/lib/auth/server', () => ({
  auth: { getSession: mocks.getSession, token: mocks.token },
}));

vi.mock('@/lib/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-client')>();
  return { ...actual, getSubmission: mocks.getSubmission };
});

vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));

import { ApiError } from '@/lib/api-client';
import { loadSubmissionData } from './data';

const DETAIL: SubmissionDetail = {
  id: 'submission-1',
  companyName: 'Northwind Labs',
  jobTitle: 'Senior Frontend Engineer',
  jobDescription: 'Full job description',
  fileName: 'resume.pdf',
  fileSize: 253952,
  mimeType: 'application/pdf',
  status: 'pending',
  failureCode: null,
  analyzingStartedAt: null,
  createdAt: '2026-12-29T10:00:00.000Z',
  updatedAt: '2026-12-29T10:01:00.000Z',
  feedback: null,
  keywords: null,
  exampleRewrites: null,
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
  mocks.getSubmission.mockResolvedValue({ data: DETAIL });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('loadSubmissionData', () => {
  it('fetches the detail with the server JWT and returns the display name', async () => {
    const result = await loadSubmissionData('submission-1');

    expect(mocks.getSubmission).toHaveBeenCalledWith('submission-1', 'jwt-token');
    expect(result).toEqual({
      displayName: 'Omar Tarek',
      submission: DETAIL,
      error: null,
      notFound: false,
    });
  });

  it('falls back to the email when the user has no name', async () => {
    mocks.getSession.mockResolvedValue({
      data: {
        session: { token: 'opaque-session-token' },
        user: { name: '  ', email: 'user@example.com' },
      },
    });

    const result = await loadSubmissionData('submission-1');

    expect(result.displayName).toBe('user@example.com');
  });

  it('redirects to login when there is no session or JWT and on unauthorized responses', async () => {
    mocks.getSession.mockResolvedValue({ data: null });
    mocks.token.mockResolvedValue({ data: null, error: { code: 'UNAUTHORIZED' } });
    await expect(loadSubmissionData('submission-1')).rejects.toThrow('NEXT_REDIRECT');
    expect(mocks.redirect).toHaveBeenCalledWith('/login');

    mocks.getSession.mockResolvedValue({
      data: { session: { token: 'opaque' }, user: { email: 'user@example.com' } },
    });
    mocks.token.mockResolvedValue({ data: { token: 'jwt-token' }, error: null });
    mocks.getSubmission.mockRejectedValue(new ApiError(401, 'UNAUTHORIZED', 'Expired.'));
    await expect(loadSubmissionData('submission-1')).rejects.toThrow('NEXT_REDIRECT');
    expect(mocks.getSubmission).toHaveBeenCalled();
  });

  it('returns not found for missing or malformed submission ids', async () => {
    mocks.getSubmission.mockRejectedValueOnce(new ApiError(404, 'NOT_FOUND', 'Missing.'));
    await expect(loadSubmissionData('missing')).resolves.toMatchObject({
      submission: null,
      error: null,
      notFound: true,
    });

    mocks.getSubmission.mockRejectedValueOnce(new ApiError(400, 'VALIDATION_ERROR', 'Invalid.'));
    await expect(loadSubmissionData('bad-id')).resolves.toMatchObject({ notFound: true });
  });

  it('returns API error messages and a fallback for unexpected failures', async () => {
    mocks.getSubmission.mockRejectedValueOnce(new ApiError(500, 'INTERNAL_ERROR', 'Server down.'));
    await expect(loadSubmissionData('submission-1')).resolves.toMatchObject({
      submission: null,
      error: 'Server down.',
      notFound: false,
    });

    mocks.getSubmission.mockRejectedValueOnce(new Error('network down'));
    await expect(loadSubmissionData('submission-1')).resolves.toMatchObject({
      error: 'Could not load this review. Try again.',
    });
  });
});
