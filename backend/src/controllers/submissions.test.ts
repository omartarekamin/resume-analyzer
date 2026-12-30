import type { Request, Response } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  listSubmissionsForUser: vi.fn(),
}));

vi.mock('../services/submissions.js', () => ({
  listSubmissionsForUser: mocks.listSubmissionsForUser,
}));

import { listSubmissions } from './submissions.js';

function createResponse(locals: Record<string, unknown> = { userId: 'user-1' }) {
  const json = vi.fn();
  const res = { locals, json } as unknown as Response;
  return { res, json };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('listSubmissions controller', () => {
  it('parses the query, scopes to the authenticated user and returns data', async () => {
    const page = { items: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } };
    mocks.listSubmissionsForUser.mockResolvedValue(page);
    const { res, json } = createResponse();
    const req = {
      query: { q: '  Acme ', page: '2', limit: '10' },
    } as unknown as Request;

    await listSubmissions(req, res);

    expect(mocks.listSubmissionsForUser).toHaveBeenCalledWith('user-1', {
      q: 'Acme',
      page: 2,
      limit: 10,
    });
    expect(json).toHaveBeenCalledWith({ data: page });
  });

  it('throws unauthorized when no user id is present', async () => {
    const { res } = createResponse({});
    const req = { query: {} } as unknown as Request;

    await expect(listSubmissions(req, res)).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED',
    });
    expect(mocks.listSubmissionsForUser).not.toHaveBeenCalled();
  });

  it('throws a ZodError for invalid query values', async () => {
    const { res } = createResponse();
    const req = { query: { page: '0' } } as unknown as Request;

    await expect(listSubmissions(req, res)).rejects.toMatchObject({ name: 'ZodError' });
  });
});
