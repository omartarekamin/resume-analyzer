import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock('./client.js', () => ({
  db: { select: mocks.select, transaction: mocks.transaction },
}));

import {
  deleteSubmissionRow,
  getSubmissionDetailRow,
  getSubmissionFileRow,
  listSubmissionRows,
} from './submissions.js';

const ROW = {
  id: 'submission-1',
  companyName: 'Northwind Labs',
  jobTitle: 'Senior Frontend Engineer',
  fileName: 'resume.pdf',
  fileSize: 253952,
  mimeType: 'application/pdf',
  status: 'complete',
  createdAt: new Date('2026-12-29T10:00:00.000Z'),
  updatedAt: new Date('2026-12-29T10:01:00.000Z'),
  overallScore: 84,
  result: { feedback: { ATS: { score: 80 } } },
};

function setupDb(rows: unknown[], totalRows: unknown[]) {
  const offset = vi.fn().mockResolvedValue(rows);
  const limit = vi.fn(() => ({ offset }));
  const orderBy = vi.fn(() => ({ limit }));
  const whereRows = vi.fn(() => ({ orderBy }));
  const leftJoin = vi.fn(() => ({ where: whereRows }));
  const fromRows = vi.fn(() => ({ leftJoin }));

  const whereCount = vi.fn().mockResolvedValue(totalRows);
  const fromCount = vi.fn(() => ({ where: whereCount }));

  let selectCall = 0;
  mocks.select.mockImplementation(() => {
    selectCall += 1;
    return selectCall === 1 ? { from: fromRows } : { from: fromCount };
  });

  return { limit, offset, orderBy, whereRows, whereCount };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('listSubmissionRows', () => {
  it('queries owned rows newest first with pagination and returns the total', async () => {
    const chain = setupDb([ROW], [{ total: 21 }]);

    const result = await listSubmissionRows({
      userId: 'user-1',
      searchPattern: '%Acme%',
      limit: 10,
      offset: 10,
    });

    expect(result).toEqual({ rows: [ROW], total: 21 });
    expect(chain.orderBy).toHaveBeenCalledOnce();
    expect(chain.limit).toHaveBeenCalledWith(10);
    expect(chain.offset).toHaveBeenCalledWith(10);
    expect(chain.whereRows).toHaveBeenCalledOnce();
    expect(chain.whereCount).toHaveBeenCalledOnce();
  });

  it('skips the search predicate when no pattern is given and handles missing totals', async () => {
    setupDb([], []);

    const result = await listSubmissionRows({
      userId: 'user-1',
      searchPattern: null,
      limit: 20,
      offset: 0,
    });

    expect(result).toEqual({ rows: [], total: 0 });
  });
});

describe('getSubmissionFileRow', () => {
  function setupFileDb(rows: unknown[]) {
    const limit = vi.fn().mockResolvedValue(rows);
    const where = vi.fn(() => ({ limit }));
    const from = vi.fn(() => ({ where }));
    mocks.select.mockReturnValue({ from });
    return { where, limit };
  }

  it('queries the file metadata by owned submission id', async () => {
    const fileRow = {
      fileKey: 'user-1/file.pdf',
      fileName: 'resume.pdf',
      mimeType: 'application/pdf',
    };
    const chain = setupFileDb([fileRow]);

    await expect(getSubmissionFileRow('user-1', 'submission-1')).resolves.toEqual(fileRow);
    expect(chain.where).toHaveBeenCalledOnce();
    expect(chain.limit).toHaveBeenCalledWith(1);
  });

  it('returns null when the submission is not owned by the user', async () => {
    setupFileDb([]);

    await expect(getSubmissionFileRow('user-1', 'submission-2')).resolves.toBeNull();
  });
});

describe('getSubmissionDetailRow', () => {
  function setupDetailDb(rows: unknown[]) {
    const limit = vi.fn().mockResolvedValue(rows);
    const where = vi.fn(() => ({ limit }));
    const leftJoin = vi.fn(() => ({ where }));
    const from = vi.fn(() => ({ leftJoin }));
    mocks.select.mockReturnValue({ from });
    return { from, leftJoin, where, limit };
  }

  it('queries the owned submission joined with its result', async () => {
    const detailRow = {
      ...ROW,
      jobDescription: 'Full job description',
      failureCode: null,
      analyzingStartedAt: null,
    };
    const chain = setupDetailDb([detailRow]);

    await expect(getSubmissionDetailRow('user-1', 'submission-1')).resolves.toEqual(detailRow);
    expect(chain.leftJoin).toHaveBeenCalledOnce();
    expect(chain.where).toHaveBeenCalledOnce();
    expect(chain.limit).toHaveBeenCalledWith(1);
  });

  it('returns null when the submission is not owned by the user', async () => {
    setupDetailDb([]);

    await expect(getSubmissionDetailRow('user-1', 'submission-2')).resolves.toBeNull();
  });
});

describe('deleteSubmissionRow', () => {
  it('deletes the result and owned submission inside a transaction', async () => {
    const deleteResultWhere = vi.fn().mockResolvedValue(undefined);
    const deleteSubmissionWhere = vi.fn().mockResolvedValue(undefined);
    const tx = {
      delete: vi
        .fn()
        .mockReturnValueOnce({ where: deleteResultWhere })
        .mockReturnValueOnce({ where: deleteSubmissionWhere }),
    };
    mocks.transaction.mockImplementation((callback: (client: typeof tx) => unknown) =>
      Promise.resolve(callback(tx)),
    );

    await deleteSubmissionRow('user-1', 'submission-1');

    expect(mocks.transaction).toHaveBeenCalledOnce();
    expect(tx.delete).toHaveBeenCalledTimes(2);
    expect(deleteResultWhere).toHaveBeenCalledOnce();
    expect(deleteSubmissionWhere).toHaveBeenCalledOnce();
  });
});
