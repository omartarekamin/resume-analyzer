import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  transaction: vi.fn(),
  update: vi.fn(),
  insert: vi.fn(),
}));

vi.mock('./client.js', () => ({
  db: {
    select: mocks.select,
    transaction: mocks.transaction,
    update: mocks.update,
    insert: mocks.insert,
  },
}));

import {
  createSubmissionRow,
  deleteSubmissionRow,
  failStaleSubmissionRow,
  getSubmissionDetailRow,
  getSubmissionFileRow,
  getUserStorageBytes,
  listSubmissionRows,
  markSubmissionAnalyzing,
  markSubmissionFailed,
  recoverInterruptedSubmissionRows,
  saveAnalysisResultRow,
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

describe('getUserStorageBytes', () => {
  function setupStorageDb(rows: unknown[]) {
    const where = vi.fn().mockResolvedValue(rows);
    const from = vi.fn(() => ({ where }));
    mocks.select.mockReturnValue({ from });
    return { from, where };
  }

  it('returns the summed file size for the owned submissions', async () => {
    const chain = setupStorageDb([{ total: '1048576' }]);

    await expect(getUserStorageBytes('user-1')).resolves.toBe(1048576);
    expect(chain.from).toHaveBeenCalledOnce();
    expect(chain.where).toHaveBeenCalledOnce();
  });

  it('returns zero when the sum is missing or empty', async () => {
    setupStorageDb([]);
    await expect(getUserStorageBytes('user-1')).resolves.toBe(0);

    setupStorageDb([{ total: '0' }]);
    await expect(getUserStorageBytes('user-1')).resolves.toBe(0);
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

const VALID_RESULT = {
  feedback: {
    overallScore: 84,
    ATS: { score: 88, tips: [{ type: 'good' as const, tip: 'Clear headings.' }] },
    toneAndStyle: { score: 81, tips: [{ type: 'good' as const, tip: 'Direct tone.' }] },
    content: { score: 79, tips: [{ type: 'improve' as const, tip: 'Add measurable results.' }] },
    structure: { score: 86, tips: [{ type: 'good' as const, tip: 'Clear order.' }] },
    skills: { score: 83, tips: [{ type: 'good' as const, tip: 'Relevant tools.' }] },
  },
  keywords: { matched: ['React'], missing: ['Docker'] },
  exampleRewrites: [
    {
      original: 'Worked on the app.',
      improved: 'Built [feature] using [tool].',
      note: 'Use a real result you can support.',
    },
  ],
};

function setupUpdate(rows: unknown[]) {
  const returning = vi.fn().mockResolvedValue(rows);
  const where = vi.fn(() => ({ returning }));
  const set = vi.fn(() => ({ where }));
  mocks.update.mockReturnValue({ set });
  return { set, where, returning };
}

describe('createSubmissionRow', () => {
  it('inserts and returns the new submission row', async () => {
    const returning = vi.fn().mockResolvedValue([ROW]);
    const values = vi.fn(() => ({ returning }));
    mocks.insert.mockReturnValue({ values });

    const input = {
      userId: 'user-1',
      companyName: 'Northwind Labs',
      jobTitle: 'Senior Frontend Engineer',
      jobDescription: 'Full job description',
      fileKey: 'user-1/file.pdf',
      fileName: 'resume.pdf',
      fileSize: 253952,
      mimeType: 'application/pdf',
    };

    await expect(createSubmissionRow(input)).resolves.toEqual(ROW);
    expect(values).toHaveBeenCalledWith(input);
  });

  it('throws when the insert returns no row', async () => {
    mocks.insert.mockReturnValue({
      values: vi.fn(() => ({ returning: vi.fn().mockResolvedValue([]) })),
    });

    await expect(
      createSubmissionRow({
        userId: 'user-1',
        companyName: 'Northwind Labs',
        jobTitle: 'Senior Frontend Engineer',
        jobDescription: 'Full job description',
        fileKey: 'user-1/file.pdf',
        fileName: 'resume.pdf',
        fileSize: 253952,
        mimeType: 'application/pdf',
      }),
    ).rejects.toThrow('Failed to create the submission row.');
  });
});

describe('analysis status row updates', () => {
  it('moves pending or failed rows to analyzing with a conditional update', async () => {
    const chain = setupUpdate([{ id: 'submission-1' }]);
    const startedAt = new Date('2026-12-29T10:00:00.000Z');

    await expect(markSubmissionAnalyzing('user-1', 'submission-1', startedAt)).resolves.toBe(true);
    expect(chain.set).toHaveBeenCalledWith({
      status: 'analyzing',
      analyzingStartedAt: startedAt,
      failureCode: null,
      updatedAt: startedAt,
    });

    setupUpdate([]);
    await expect(markSubmissionAnalyzing('user-1', 'submission-1', startedAt)).resolves.toBe(false);
  });

  it('marks failed, stale and interrupted rows as failed', async () => {
    setupUpdate([]);
    await markSubmissionFailed('user-1', 'submission-1', 'timeout');
    expect(mocks.update).toHaveBeenCalledOnce();

    setupUpdate([]);
    await failStaleSubmissionRow('user-1', 'submission-1', new Date('2026-12-29T09:57:00.000Z'));
    expect(mocks.update).toHaveBeenCalledTimes(2);

    setupUpdate([]);
    await recoverInterruptedSubmissionRows();
    expect(mocks.update).toHaveBeenCalledTimes(3);
  });
});

describe('saveAnalysisResultRow', () => {
  it('marks the submission complete and upserts the result in one transaction', async () => {
    const updateReturning = vi.fn().mockResolvedValue([{ id: 'submission-1' }]);
    const updateWhere = vi.fn(() => ({ returning: updateReturning }));
    const updateSet = vi.fn(() => ({ where: updateWhere }));
    const onConflictDoUpdate = vi.fn().mockResolvedValue(undefined);
    const insertValues = vi.fn(() => ({ onConflictDoUpdate }));
    const tx = {
      update: vi.fn(() => ({ set: updateSet })),
      insert: vi.fn(() => ({ values: insertValues })),
    };
    mocks.transaction.mockImplementation((callback: (client: typeof tx) => unknown) =>
      Promise.resolve(callback(tx)),
    );

    await expect(
      saveAnalysisResultRow('user-1', 'submission-1', VALID_RESULT, 'prompt-v1', 'model-1'),
    ).resolves.toBe(true);

    expect(insertValues).toHaveBeenCalledWith({
      submissionId: 'submission-1',
      promptVersion: 'prompt-v1',
      model: 'model-1',
      overallScore: 84,
      result: VALID_RESULT,
    });
    expect(onConflictDoUpdate).toHaveBeenCalledOnce();
    const conflictCall = onConflictDoUpdate.mock.calls[0] as [
      { target: unknown; set: Record<string, unknown> },
    ];
    expect(conflictCall[0].target).toBeDefined();
    expect(conflictCall[0].set).toMatchObject({
      promptVersion: 'prompt-v1',
      model: 'model-1',
      overallScore: 84,
      result: VALID_RESULT,
    });
  });

  it('does not write a result when the row was deleted or is no longer analyzing', async () => {
    const tx = {
      update: vi.fn(() => ({
        set: vi.fn(() => ({ where: vi.fn(() => ({ returning: vi.fn().mockResolvedValue([]) })) })),
      })),
      insert: vi.fn(),
    };
    mocks.transaction.mockImplementation((callback: (client: typeof tx) => unknown) =>
      Promise.resolve(callback(tx)),
    );

    await expect(
      saveAnalysisResultRow('user-1', 'submission-1', VALID_RESULT, 'prompt-v1', 'model-1'),
    ).resolves.toBe(false);
    expect(tx.insert).not.toHaveBeenCalled();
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
