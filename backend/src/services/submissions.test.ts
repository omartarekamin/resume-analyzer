import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  listSubmissionRows: vi.fn(),
  getSubmissionFileRow: vi.fn(),
  getStoredObject: vi.fn(),
}));

vi.mock('../db/submissions.js', () => ({
  listSubmissionRows: mocks.listSubmissionRows,
  getSubmissionFileRow: mocks.getSubmissionFileRow,
}));

vi.mock('./storage.js', () => ({
  getStoredObject: mocks.getStoredObject,
}));

import {
  buildSearchPattern,
  getSubmissionFileForUser,
  listSubmissionsForUser,
} from './submissions.js';

const CREATED_AT = new Date('2026-12-29T10:00:00.000Z');
const UPDATED_AT = new Date('2026-12-29T10:01:00.000Z');

function baseRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'submission-1',
    companyName: 'Northwind Labs',
    jobTitle: 'Senior Frontend Engineer',
    fileName: 'resume.pdf',
    fileSize: 253952,
    mimeType: 'application/pdf',
    status: 'complete' as const,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    overallScore: 84,
    result: { feedback: { ATS: { score: 80 } } },
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('buildSearchPattern', () => {
  it('returns null for empty search terms', () => {
    expect(buildSearchPattern(undefined)).toBeNull();
    expect(buildSearchPattern('   ')).toBeNull();
  });

  it('trims and escapes wildcard and escape characters', () => {
    expect(buildSearchPattern('  100%_match\\ ')).toBe('%100\\%\\_match\\\\%');
  });

  it('wraps the trimmed term with partial match wildcards', () => {
    expect(buildSearchPattern(' Northwind ')).toBe('%Northwind%');
  });
});

describe('listSubmissionsForUser', () => {
  it('maps complete rows with scores and ISO dates', async () => {
    mocks.listSubmissionRows.mockResolvedValue({
      rows: [baseRow()],
      total: 1,
    });

    const result = await listSubmissionsForUser('user-1', { page: 1, limit: 20 });

    expect(mocks.listSubmissionRows).toHaveBeenCalledWith({
      userId: 'user-1',
      searchPattern: null,
      limit: 20,
      offset: 0,
    });
    expect(result).toEqual({
      items: [
        {
          id: 'submission-1',
          companyName: 'Northwind Labs',
          jobTitle: 'Senior Frontend Engineer',
          fileName: 'resume.pdf',
          fileSize: 253952,
          mimeType: 'application/pdf',
          status: 'complete',
          overallScore: 84,
          atsScore: 80,
          createdAt: '2026-12-29T10:00:00.000Z',
          updatedAt: '2026-12-29T10:01:00.000Z',
        },
      ],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
  });

  it('hides scores for incomplete submissions and handles invalid stored results', async () => {
    mocks.listSubmissionRows.mockResolvedValue({
      rows: [
        baseRow({ id: 'pending-1', status: 'pending', overallScore: 50 }),
        baseRow({ id: 'complete-2', result: { feedback: {} } }),
      ],
      total: 21,
    });

    const result = await listSubmissionsForUser('user-1', { q: 'Acme', page: 2, limit: 10 });

    expect(mocks.listSubmissionRows).toHaveBeenCalledWith({
      userId: 'user-1',
      searchPattern: '%Acme%',
      limit: 10,
      offset: 10,
    });
    expect(result.items[0]).toMatchObject({
      status: 'pending',
      overallScore: null,
      atsScore: null,
    });
    expect(result.items[1]).toMatchObject({ status: 'complete', atsScore: null });
    expect(result.pagination).toEqual({ page: 2, limit: 10, total: 21, totalPages: 3 });
  });
});

describe('getSubmissionFileForUser', () => {
  it('loads the stored bytes for an owned submission', async () => {
    const bytes = new Uint8Array([37, 80, 68, 70, 45]);
    mocks.getSubmissionFileRow.mockResolvedValue({
      fileKey: 'user-1/file.pdf',
      fileName: 'resume.pdf',
      mimeType: 'application/pdf',
    });
    mocks.getStoredObject.mockResolvedValue(bytes);

    await expect(getSubmissionFileForUser('user-1', 'submission-1')).resolves.toEqual({
      bytes,
      fileName: 'resume.pdf',
      mimeType: 'application/pdf',
    });
    expect(mocks.getSubmissionFileRow).toHaveBeenCalledWith('user-1', 'submission-1');
    expect(mocks.getStoredObject).toHaveBeenCalledWith('user-1/file.pdf');
  });

  it('returns not found for another user or a missing submission without reading storage', async () => {
    mocks.getSubmissionFileRow.mockResolvedValue(null);

    await expect(getSubmissionFileForUser('user-1', 'submission-2')).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
      message: 'Submission not found.',
    });
    expect(mocks.getStoredObject).not.toHaveBeenCalled();
  });
});
