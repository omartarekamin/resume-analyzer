import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  listSubmissionRows: vi.fn(),
  getSubmissionFileRow: vi.fn(),
  getSubmissionDetailRow: vi.fn(),
  getUserStorageBytes: vi.fn(),
  deleteSubmissionRow: vi.fn(),
  createSubmissionRow: vi.fn(),
  markSubmissionAnalyzing: vi.fn(),
  markSubmissionFailed: vi.fn(),
  failStaleSubmissionRow: vi.fn(),
  recoverInterruptedSubmissionRows: vi.fn(),
  saveAnalysisResultRow: vi.fn(),
  getStoredObject: vi.fn(),
  deleteStoredObject: vi.fn(),
  putStoredObject: vi.fn(),
  validateResumeFile: vi.fn(),
  extractResumeText: vi.fn(),
  runAnalysisModel: vi.fn(),
}));

vi.mock('../db/submissions.js', () => ({
  listSubmissionRows: mocks.listSubmissionRows,
  getSubmissionFileRow: mocks.getSubmissionFileRow,
  getSubmissionDetailRow: mocks.getSubmissionDetailRow,
  getUserStorageBytes: mocks.getUserStorageBytes,
  deleteSubmissionRow: mocks.deleteSubmissionRow,
  createSubmissionRow: mocks.createSubmissionRow,
  markSubmissionAnalyzing: mocks.markSubmissionAnalyzing,
  markSubmissionFailed: mocks.markSubmissionFailed,
  failStaleSubmissionRow: mocks.failStaleSubmissionRow,
  recoverInterruptedSubmissionRows: mocks.recoverInterruptedSubmissionRows,
  saveAnalysisResultRow: mocks.saveAnalysisResultRow,
}));

vi.mock('./storage.js', () => ({
  getStoredObject: mocks.getStoredObject,
  deleteStoredObject: mocks.deleteStoredObject,
  putStoredObject: mocks.putStoredObject,
}));

vi.mock('./resume.js', () => ({
  validateResumeFile: mocks.validateResumeFile,
  extractResumeText: mocks.extractResumeText,
  PDF_MIME_TYPE: 'application/pdf',
  DOCX_MIME_TYPE: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}));

vi.mock('./model.js', () => {
  class ModelAnalysisError extends Error {
    readonly failureCode: string;
    constructor(failureCode: string) {
      super(failureCode);
      this.failureCode = failureCode;
    }
  }
  return {
    runAnalysisModel: mocks.runAnalysisModel,
    ModelAnalysisError,
  };
});

import {
  analyzeSubmissionForUser,
  buildSearchPattern,
  createSubmissionForUser,
  deleteSubmissionForUser,
  getSubmissionFileForUser,
  getSubmissionForUser,
  listSubmissionsForUser,
  MAX_STORAGE_BYTES_PER_USER,
  recoverInterruptedAnalyses,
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
  mocks.getUserStorageBytes.mockResolvedValue(0);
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

function detailRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'submission-1',
    companyName: 'Northwind Labs',
    jobTitle: 'Senior Frontend Engineer',
    jobDescription: 'Full job description',
    fileKey: 'user-1/file.pdf',
    fileName: 'resume.pdf',
    fileSize: 253952,
    mimeType: 'application/pdf',
    status: 'complete' as const,
    failureCode: null,
    analyzingStartedAt: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    result: VALID_RESULT,
    ...overrides,
  };
}

describe('getSubmissionForUser', () => {
  it('returns the complete detail with validated result fields', async () => {
    mocks.getSubmissionDetailRow.mockResolvedValue(detailRow());

    const detail = await getSubmissionForUser('user-1', 'submission-1');

    expect(mocks.failStaleSubmissionRow).toHaveBeenCalledWith(
      'user-1',
      'submission-1',
      expect.any(Date),
    );
    expect(mocks.getSubmissionDetailRow).toHaveBeenCalledWith('user-1', 'submission-1');
    expect(detail).toEqual({
      id: 'submission-1',
      companyName: 'Northwind Labs',
      jobTitle: 'Senior Frontend Engineer',
      jobDescription: 'Full job description',
      fileName: 'resume.pdf',
      fileSize: 253952,
      mimeType: 'application/pdf',
      status: 'complete',
      failureCode: null,
      analyzingStartedAt: null,
      createdAt: '2026-12-29T10:00:00.000Z',
      updatedAt: '2026-12-29T10:01:00.000Z',
      feedback: VALID_RESULT.feedback,
      keywords: VALID_RESULT.keywords,
      exampleRewrites: VALID_RESULT.exampleRewrites,
    });
  });

  it('returns null result fields for incomplete and invalid stored results', async () => {
    const startedAt = new Date('2026-12-29T10:00:30.000Z');
    mocks.getSubmissionDetailRow.mockResolvedValueOnce(
      detailRow({
        status: 'analyzing',
        analyzingStartedAt: startedAt,
        result: null,
      }),
    );
    const analyzing = await getSubmissionForUser('user-1', 'submission-1');
    expect(analyzing).toMatchObject({
      status: 'analyzing',
      analyzingStartedAt: '2026-12-29T10:00:30.000Z',
      failureCode: null,
      feedback: null,
      keywords: null,
      exampleRewrites: null,
    });

    mocks.getSubmissionDetailRow.mockResolvedValueOnce(
      detailRow({
        status: 'failed',
        failureCode: 'timeout',
        result: null,
      }),
    );
    const failed = await getSubmissionForUser('user-1', 'submission-1');
    expect(failed).toMatchObject({
      status: 'failed',
      failureCode: 'timeout',
      analyzingStartedAt: null,
      feedback: null,
    });

    mocks.getSubmissionDetailRow.mockResolvedValueOnce(
      detailRow({ status: 'complete', result: { feedback: {} } }),
    );
    const invalid = await getSubmissionForUser('user-1', 'submission-1');
    expect(invalid.feedback).toBeNull();
  });

  it('returns not found for another user or a missing submission', async () => {
    mocks.getSubmissionDetailRow.mockResolvedValue(null);

    await expect(getSubmissionForUser('user-1', 'submission-2')).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
      message: 'Submission not found.',
    });
  });
});

describe('createSubmissionForUser', () => {
  const RESUME_BYTES = new Uint8Array(Buffer.from('%PDF-1.7', 'latin1'));
  const input = {
    companyName: 'Northwind Labs',
    jobTitle: 'Senior Frontend Engineer',
    jobDescription: 'Full job description',
    resume: {
      bytes: RESUME_BYTES,
      fileName: 'resume.pdf',
      mimeType: 'application/pdf',
    },
  };

  it('validates and extracts the resume, stores the object and returns the created detail', async () => {
    mocks.validateResumeFile.mockReturnValue({ extension: 'pdf', mimeType: 'application/pdf' });
    mocks.extractResumeText.mockResolvedValue('Extracted resume text');
    mocks.putStoredObject.mockResolvedValue(undefined);
    mocks.createSubmissionRow.mockResolvedValue({
      id: 'submission-1',
      userId: 'user-1',
      companyName: 'Northwind Labs',
      jobTitle: 'Senior Frontend Engineer',
      jobDescription: 'Full job description',
      fileKey: 'user-1/file.pdf',
      fileName: 'resume.pdf',
      fileSize: RESUME_BYTES.byteLength,
      mimeType: 'application/pdf',
      status: 'pending',
      analyzingStartedAt: null,
      failureCode: null,
      createdAt: CREATED_AT,
      updatedAt: UPDATED_AT,
    });

    const detail = await createSubmissionForUser('user-1', input);

    expect(mocks.extractResumeText).toHaveBeenCalledWith(RESUME_BYTES, 'application/pdf');
    expect(mocks.putStoredObject).toHaveBeenCalledWith(
      expect.stringMatching(/^user-1\/[0-9a-f-]+\.pdf$/),
      RESUME_BYTES,
      'application/pdf',
    );
    const createCall = mocks.createSubmissionRow.mock.calls[0] as [
      {
        fileKey: string;
        userId: string;
        companyName: string;
        jobTitle: string;
        jobDescription: string;
        fileName: string;
        fileSize: number;
        mimeType: string;
      },
    ];
    expect(createCall[0].fileKey).toMatch(/^user-1\/[0-9a-f-]+\.pdf$/);
    expect(createCall[0]).toMatchObject({
      userId: 'user-1',
      companyName: 'Northwind Labs',
      jobTitle: 'Senior Frontend Engineer',
      jobDescription: 'Full job description',
      fileName: 'resume.pdf',
      fileSize: RESUME_BYTES.byteLength,
      mimeType: 'application/pdf',
    });
    expect(detail).toMatchObject({
      id: 'submission-1',
      status: 'pending',
      failureCode: null,
      analyzingStartedAt: null,
      feedback: null,
      keywords: null,
      exampleRewrites: null,
    });
  });

  it('deletes the uploaded object when saving metadata fails', async () => {
    mocks.validateResumeFile.mockReturnValue({ extension: 'pdf', mimeType: 'application/pdf' });
    mocks.extractResumeText.mockResolvedValue('Extracted resume text');
    mocks.putStoredObject.mockResolvedValue(undefined);
    mocks.createSubmissionRow.mockRejectedValue(new Error('database down'));
    mocks.deleteStoredObject.mockRejectedValue(new Error('storage down'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(createSubmissionForUser('user-1', input)).rejects.toThrow('database down');
    expect(mocks.deleteStoredObject).toHaveBeenCalledWith(expect.stringMatching(/^user-1\//));
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });

  it('rejects an upload that would exceed the per-user storage quota before extracting text', async () => {
    mocks.validateResumeFile.mockReturnValue({ extension: 'pdf', mimeType: 'application/pdf' });
    mocks.getUserStorageBytes.mockResolvedValue(
      MAX_STORAGE_BYTES_PER_USER - RESUME_BYTES.byteLength + 1,
    );

    await expect(createSubmissionForUser('user-1', input)).rejects.toMatchObject({
      status: 422,
      code: 'STORAGE_QUOTA_EXCEEDED',
      message:
        'This upload would exceed your 100 MB storage quota. Delete a submission and try again.',
    });
    expect(mocks.extractResumeText).not.toHaveBeenCalled();
    expect(mocks.putStoredObject).not.toHaveBeenCalled();
    expect(mocks.createSubmissionRow).not.toHaveBeenCalled();
  });

  it('serializes concurrent uploads for one user so the quota check sees the first upload', async () => {
    mocks.validateResumeFile.mockReturnValue({ extension: 'pdf', mimeType: 'application/pdf' });
    mocks.getUserStorageBytes
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(MAX_STORAGE_BYTES_PER_USER);
    mocks.extractResumeText.mockResolvedValue('Extracted resume text');
    mocks.putStoredObject.mockResolvedValue(undefined);
    mocks.createSubmissionRow.mockResolvedValue({
      id: 'submission-1',
      userId: 'user-1',
      companyName: 'Northwind Labs',
      jobTitle: 'Senior Frontend Engineer',
      jobDescription: 'Full job description',
      fileKey: 'user-1/file.pdf',
      fileName: 'resume.pdf',
      fileSize: RESUME_BYTES.byteLength,
      mimeType: 'application/pdf',
      status: 'pending',
      analyzingStartedAt: null,
      failureCode: null,
      createdAt: CREATED_AT,
      updatedAt: UPDATED_AT,
    });

    const first = createSubmissionForUser('user-1', input);
    const second = createSubmissionForUser('user-1', input);

    await expect(first).resolves.toMatchObject({ id: 'submission-1' });
    await expect(second).rejects.toMatchObject({ code: 'STORAGE_QUOTA_EXCEEDED' });
    expect(mocks.getUserStorageBytes).toHaveBeenCalledTimes(2);
    expect(mocks.getUserStorageBytes).toHaveBeenNthCalledWith(1, 'user-1');
  });
});

describe('analyzeSubmissionForUser', () => {
  const analyzingRow = detailRow({
    status: 'pending',
    failureCode: null,
    analyzingStartedAt: null,
    result: null,
  });
  const modelOutput = {
    result: VALID_RESULT,
    promptVersion: 'resume-analysis-v1',
    model: 'deepseek-v4-pro',
  };

  it('transitions to analyzing, calls the model and returns the completed detail', async () => {
    mocks.getSubmissionDetailRow
      .mockResolvedValueOnce(analyzingRow)
      .mockResolvedValueOnce(detailRow());
    mocks.markSubmissionAnalyzing.mockResolvedValue(true);
    mocks.getStoredObject.mockResolvedValue(new Uint8Array([37, 80, 68, 70]));
    mocks.extractResumeText.mockResolvedValue('Extracted resume text');
    mocks.runAnalysisModel.mockResolvedValue(modelOutput);
    mocks.saveAnalysisResultRow.mockResolvedValue(true);

    const detail = await analyzeSubmissionForUser('user-1', 'submission-1');

    expect(mocks.markSubmissionAnalyzing).toHaveBeenCalledWith(
      'user-1',
      'submission-1',
      expect.any(Date),
    );
    expect(mocks.extractResumeText).toHaveBeenCalledWith(
      new Uint8Array([37, 80, 68, 70]),
      'application/pdf',
    );
    expect(mocks.runAnalysisModel).toHaveBeenCalledWith({
      submissionId: 'submission-1',
      resumeText: 'Extracted resume text',
      jobDescription: 'Full job description',
    });
    expect(mocks.saveAnalysisResultRow).toHaveBeenCalledWith(
      'user-1',
      'submission-1',
      VALID_RESULT,
      'resume-analysis-v1',
      'deepseek-v4-pro',
    );
    expect(detail).toMatchObject({ status: 'complete', feedback: VALID_RESULT.feedback });
  });

  it('rejects missing, complete and already-analyzing submissions', async () => {
    mocks.getSubmissionDetailRow.mockResolvedValueOnce(null);
    await expect(analyzeSubmissionForUser('user-1', 'submission-1')).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
    });

    mocks.getSubmissionDetailRow.mockResolvedValueOnce(detailRow({ status: 'complete' }));
    await expect(analyzeSubmissionForUser('user-1', 'submission-1')).rejects.toMatchObject({
      status: 409,
      code: 'ANALYSIS_ALREADY_COMPLETE',
    });

    mocks.getSubmissionDetailRow.mockResolvedValueOnce(detailRow({ status: 'analyzing' }));
    await expect(analyzeSubmissionForUser('user-1', 'submission-1')).rejects.toMatchObject({
      status: 409,
      code: 'ANALYSIS_IN_PROGRESS',
    });
  });

  it('rechecks the status when the conditional update loses a race', async () => {
    mocks.getSubmissionDetailRow
      .mockResolvedValueOnce(analyzingRow)
      .mockResolvedValueOnce(detailRow({ status: 'complete' }));
    mocks.markSubmissionAnalyzing.mockResolvedValue(false);

    await expect(analyzeSubmissionForUser('user-1', 'submission-1')).rejects.toMatchObject({
      status: 409,
      code: 'ANALYSIS_ALREADY_COMPLETE',
    });
  });

  it('marks extraction failures and returns ANALYSIS_FAILED', async () => {
    mocks.getSubmissionDetailRow.mockResolvedValueOnce(analyzingRow);
    mocks.markSubmissionAnalyzing.mockResolvedValue(true);
    mocks.getStoredObject.mockRejectedValue(new Error('missing object'));

    await expect(analyzeSubmissionForUser('user-1', 'submission-1')).rejects.toMatchObject({
      status: 502,
      code: 'ANALYSIS_FAILED',
    });
    expect(mocks.markSubmissionFailed).toHaveBeenCalledWith(
      'user-1',
      'submission-1',
      'extraction_failed',
    );
  });

  it('marks timeout, invalid output and provider failures', async () => {
    const { ModelAnalysisError } = await import('./model.js');
    mocks.getSubmissionDetailRow.mockResolvedValue(analyzingRow);
    mocks.markSubmissionAnalyzing.mockResolvedValue(true);
    mocks.getStoredObject.mockResolvedValue(new Uint8Array([1]));
    mocks.extractResumeText.mockResolvedValue('Extracted resume text');
    mocks.runAnalysisModel.mockRejectedValueOnce(new ModelAnalysisError('timeout', 'Timed out.'));

    await expect(analyzeSubmissionForUser('user-1', 'submission-1')).rejects.toMatchObject({
      status: 504,
      code: 'ANALYSIS_TIMEOUT',
    });
    expect(mocks.markSubmissionFailed).toHaveBeenLastCalledWith(
      'user-1',
      'submission-1',
      'timeout',
    );

    mocks.runAnalysisModel.mockRejectedValueOnce(
      new ModelAnalysisError('invalid_output', 'Invalid output.'),
    );
    await expect(analyzeSubmissionForUser('user-1', 'submission-1')).rejects.toMatchObject({
      status: 502,
      code: 'ANALYSIS_FAILED',
    });
    expect(mocks.markSubmissionFailed).toHaveBeenLastCalledWith(
      'user-1',
      'submission-1',
      'invalid_output',
    );

    mocks.runAnalysisModel.mockRejectedValueOnce(new Error('unexpected'));
    await expect(analyzeSubmissionForUser('user-1', 'submission-1')).rejects.toMatchObject({
      status: 502,
      code: 'ANALYSIS_FAILED',
    });
    expect(mocks.markSubmissionFailed).toHaveBeenLastCalledWith(
      'user-1',
      'submission-1',
      'provider_error',
    );
  });

  it('logs a failure to persist the failed status instead of masking the analysis error', async () => {
    const { ModelAnalysisError } = await import('./model.js');
    mocks.getSubmissionDetailRow.mockResolvedValueOnce(analyzingRow);
    mocks.markSubmissionAnalyzing.mockResolvedValue(true);
    mocks.getStoredObject.mockResolvedValue(new Uint8Array([1]));
    mocks.extractResumeText.mockResolvedValue('Extracted resume text');
    mocks.runAnalysisModel.mockRejectedValueOnce(
      new ModelAnalysisError('provider_error', 'Provider error.'),
    );
    mocks.markSubmissionFailed.mockRejectedValueOnce(new Error('database down'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(analyzeSubmissionForUser('user-1', 'submission-1')).rejects.toMatchObject({
      status: 502,
      code: 'ANALYSIS_FAILED',
    });
    expect(log).toHaveBeenCalledWith(expect.stringContaining('failed to mark analysis failed'));
    log.mockRestore();
  });

  it('returns not found when the row disappears before the result is saved', async () => {
    mocks.getSubmissionDetailRow.mockResolvedValueOnce(analyzingRow);
    mocks.markSubmissionAnalyzing.mockResolvedValue(true);
    mocks.getStoredObject.mockResolvedValue(new Uint8Array([1]));
    mocks.extractResumeText.mockResolvedValue('Extracted resume text');
    mocks.runAnalysisModel.mockResolvedValue(modelOutput);
    mocks.saveAnalysisResultRow.mockResolvedValue(false);

    await expect(analyzeSubmissionForUser('user-1', 'submission-1')).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
    });
  });

  it('recovers interrupted analyses on startup', async () => {
    mocks.recoverInterruptedSubmissionRows.mockResolvedValue(undefined);
    await recoverInterruptedAnalyses();
    expect(mocks.recoverInterruptedSubmissionRows).toHaveBeenCalledOnce();
  });
});

describe('deleteSubmissionForUser', () => {
  it('deletes the stored object before deleting the database rows', async () => {
    const order: string[] = [];
    mocks.getSubmissionFileRow.mockResolvedValue({
      fileKey: 'user-1/file.pdf',
      fileName: 'resume.pdf',
      mimeType: 'application/pdf',
    });
    mocks.deleteStoredObject.mockImplementation(() => {
      order.push('storage');
      return Promise.resolve();
    });
    mocks.deleteSubmissionRow.mockImplementation(() => {
      order.push('database');
      return Promise.resolve();
    });

    await deleteSubmissionForUser('user-1', 'submission-1');

    expect(order).toEqual(['storage', 'database']);
    expect(mocks.deleteStoredObject).toHaveBeenCalledWith('user-1/file.pdf');
    expect(mocks.deleteSubmissionRow).toHaveBeenCalledWith('user-1', 'submission-1');
  });

  it('keeps the row when storage deletion fails and returns not found for unowned rows', async () => {
    mocks.getSubmissionFileRow.mockResolvedValueOnce({
      fileKey: 'user-1/file.pdf',
      fileName: 'resume.pdf',
      mimeType: 'application/pdf',
    });
    mocks.deleteStoredObject.mockRejectedValueOnce(new Error('storage down'));

    await expect(deleteSubmissionForUser('user-1', 'submission-1')).rejects.toThrow('storage down');
    expect(mocks.deleteSubmissionRow).not.toHaveBeenCalled();

    mocks.getSubmissionFileRow.mockResolvedValueOnce(null);
    await expect(deleteSubmissionForUser('user-1', 'submission-2')).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
    });
    expect(mocks.deleteStoredObject).toHaveBeenCalledTimes(1);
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
