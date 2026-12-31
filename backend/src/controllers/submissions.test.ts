import type { Request, Response } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  listSubmissionsForUser: vi.fn(),
  getSubmissionForUser: vi.fn(),
  deleteSubmissionForUser: vi.fn(),
  getSubmissionFileForUser: vi.fn(),
}));

vi.mock('../services/submissions.js', () => ({
  listSubmissionsForUser: mocks.listSubmissionsForUser,
  getSubmissionForUser: mocks.getSubmissionForUser,
  deleteSubmissionForUser: mocks.deleteSubmissionForUser,
  getSubmissionFileForUser: mocks.getSubmissionFileForUser,
}));

import {
  deleteSubmission,
  getSubmission,
  getSubmissionFile,
  listSubmissions,
} from './submissions.js';

function createResponse(locals: Record<string, unknown> = { userId: 'user-1' }) {
  const json = vi.fn();
  const headers = new Map<string, string>();
  const send = vi.fn();
  const status = vi.fn(() => res);
  const setHeader = vi.fn((name: string, value: string) => {
    headers.set(name, value);
  });
  const res = { locals, json, setHeader, status, send } as unknown as Response;
  return { res, json, headers, send, status };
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

describe('getSubmission and deleteSubmission controllers', () => {
  const SUBMISSION_ID = '00000000-0000-4000-8000-000000000001';

  it('returns the owned submission detail for the authenticated user', async () => {
    const detail = { id: SUBMISSION_ID, companyName: 'Northwind Labs' };
    mocks.getSubmissionForUser.mockResolvedValue(detail);
    const { res, json } = createResponse();
    const req = { params: { id: SUBMISSION_ID } } as unknown as Request;

    await getSubmission(req, res);

    expect(mocks.getSubmissionForUser).toHaveBeenCalledWith('user-1', SUBMISSION_ID);
    expect(json).toHaveBeenCalledWith({ data: detail });
  });

  it('deletes the owned submission and returns its id', async () => {
    mocks.deleteSubmissionForUser.mockResolvedValue(undefined);
    const { res, json } = createResponse();
    const req = { params: { id: SUBMISSION_ID } } as unknown as Request;

    await deleteSubmission(req, res);

    expect(mocks.deleteSubmissionForUser).toHaveBeenCalledWith('user-1', SUBMISSION_ID);
    expect(json).toHaveBeenCalledWith({ data: { id: SUBMISSION_ID } });
  });

  it('rejects invalid ids, missing users and missing submissions', async () => {
    const invalidReq = { params: { id: 'not-a-uuid' } } as unknown as Request;
    await expect(getSubmission(invalidReq, createResponse().res)).rejects.toMatchObject({
      name: 'ZodError',
    });

    const req = { params: { id: SUBMISSION_ID } } as unknown as Request;
    await expect(getSubmission(req, createResponse({}).res)).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED',
    });

    mocks.deleteSubmissionForUser.mockRejectedValue({ status: 404, code: 'NOT_FOUND' });
    await expect(deleteSubmission(req, createResponse().res)).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
    });
  });
});

describe('getSubmissionFile controller', () => {
  const SUBMISSION_ID = '00000000-0000-4000-8000-000000000001';

  it('scopes the file to the user and sends inline preview headers', async () => {
    const bytes = new TextEncoder().encode('%PDF-1.4');
    mocks.getSubmissionFileForUser.mockResolvedValue({
      bytes,
      fileName: 'jordan "lee" resume.pdf',
      mimeType: 'application/pdf',
    });
    const { res, headers, send, status } = createResponse();
    const req = { params: { id: SUBMISSION_ID } } as unknown as Request;

    await getSubmissionFile(req, res);

    expect(mocks.getSubmissionFileForUser).toHaveBeenCalledWith('user-1', SUBMISSION_ID);
    expect(headers.get('Content-Type')).toBe('application/pdf');
    expect(headers.get('Content-Disposition')).toBe('inline; filename="jordan _lee_ resume.pdf"');
    expect(headers.get('Cache-Control')).toBe('private, no-store');
    expect(headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(status).toHaveBeenCalledWith(200);
    expect(send).toHaveBeenCalledWith(Buffer.from(bytes));
  });

  it('rejects invalid ids, missing users and service errors', async () => {
    const req = { params: { id: 'not-a-uuid' } } as unknown as Request;
    await expect(getSubmissionFile(req, createResponse().res)).rejects.toMatchObject({
      name: 'ZodError',
    });

    const validReq = { params: { id: SUBMISSION_ID } } as unknown as Request;
    await expect(getSubmissionFile(validReq, createResponse({}).res)).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED',
    });

    mocks.getSubmissionFileForUser.mockRejectedValue({ status: 404, code: 'NOT_FOUND' });
    await expect(getSubmissionFile(validReq, createResponse().res)).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
    });
  });
});
