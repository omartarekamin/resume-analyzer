import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SubmissionsListResponse } from './schemas';

import {
  analyzeSubmission,
  apiDelete,
  apiGet,
  ApiError,
  createSubmission,
  deleteAccount,
  deleteSubmission,
  getSubmission,
  getSubmissionFile,
  listSubmissions,
} from './api-client';
import { deleteAccountResponseSchema, submissionsListResponseSchema } from './schemas';

const VALID_RESPONSE: SubmissionsListResponse = {
  data: {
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
  },
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('NEXT_PUBLIC_API_URL', 'http://localhost:4000/');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('listSubmissions', () => {
  it('sends the bearer token and returns the parsed list', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(VALID_RESPONSE));
    vi.stubGlobal('fetch', fetchMock);

    const result = await listSubmissions({
      token: 'jwt-token',
      q: '  Northwind  ',
      page: 2,
      limit: 10,
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:4000/api/v1/submissions?q=Northwind&page=2&limit=10',
      {
        headers: { Accept: 'application/json', Authorization: 'Bearer jwt-token' },
        cache: 'no-store',
      },
    );
    expect(result).toEqual(VALID_RESPONSE);
  });

  it('omits empty search and undefined pagination parameters', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(jsonResponse(VALID_RESPONSE)));
    vi.stubGlobal('fetch', fetchMock);

    await listSubmissions({ token: 'jwt-token' });
    await listSubmissions({ token: 'jwt-token', q: '   ' });

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'http://localhost:4000/api/v1/submissions',
      expect.any(Object),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      'http://localhost:4000/api/v1/submissions',
      expect.any(Object),
    );
  });

  it('maps API error envelopes to ApiError', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'RATE_LIMITED', message: 'Too many requests.' } }, 429),
      )
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'UNAUTHORIZED', message: 'Expired.' } }, 401),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(listSubmissions({ token: 'jwt-token' })).rejects.toEqual(
      expect.objectContaining({ status: 429, code: 'RATE_LIMITED', message: 'Too many requests.' }),
    );
    await expect(listSubmissions({ token: 'jwt-token' })).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED',
    });
  });

  it('uses a fallback message when an error response has no JSON envelope', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('not json', { status: 500 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(listSubmissions({ token: 'jwt-token' })).rejects.toMatchObject({
      status: 500,
      code: 'REQUEST_FAILED',
      message: 'Something went wrong. Try again.',
    });
  });

  it('rejects an invalid response body', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: { items: 'nope' } }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(listSubmissions({ token: 'jwt-token' })).rejects.toMatchObject({
      status: 500,
      code: 'INVALID_RESPONSE',
    });
  });

  it('fails clearly when the API URL is missing', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', '');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(listSubmissions({ token: 'jwt-token' })).rejects.toMatchObject({
      status: 500,
      code: 'CONFIG_ERROR',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('deleteAccount', () => {
  it('sends a DELETE request with the bearer token and parses the response', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: { deleted: true } }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(deleteAccount('jwt-token')).resolves.toEqual({ data: { deleted: true } });
    expect(fetchMock).toHaveBeenCalledWith('http://localhost:4000/api/v1/account', {
      method: 'DELETE',
      headers: { Accept: 'application/json', Authorization: 'Bearer jwt-token' },
      cache: 'no-store',
    });
  });

  it('rejects an unexpected delete response and maps API errors', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ data: { deleted: false } }))
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'UNAUTHORIZED', message: 'Log in again.' } }, 401),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(deleteAccount('jwt-token')).rejects.toMatchObject({
      status: 500,
      code: 'INVALID_RESPONSE',
    });
    await expect(deleteAccount('jwt-token')).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED',
      message: 'Log in again.',
    });
  });
});

const VALID_DETAIL = {
  data: {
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
    feedback: {
      overallScore: 84,
      ATS: { score: 88, tips: [{ type: 'good', tip: 'Clear headings.' }] },
      toneAndStyle: { score: 81, tips: [{ type: 'good', tip: 'Direct tone.' }] },
      content: { score: 79, tips: [{ type: 'improve', tip: 'Add measurable results.' }] },
      structure: { score: 86, tips: [{ type: 'good', tip: 'Clear order.' }] },
      skills: { score: 83, tips: [{ type: 'good', tip: 'Relevant tools.' }] },
    },
    keywords: { matched: ['React'], missing: ['Docker'] },
    exampleRewrites: [
      {
        original: 'Worked on the app.',
        improved: 'Built [feature] using [tool].',
        note: 'Use a real result you can support.',
      },
    ],
  },
};

describe('getSubmission and deleteSubmission', () => {
  it('fetches and parses an owned submission detail', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(VALID_DETAIL));
    vi.stubGlobal('fetch', fetchMock);

    await expect(getSubmission('submission 1', 'jwt-token')).resolves.toEqual(VALID_DETAIL);
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:4000/api/v1/submissions/submission%201',
      {
        headers: { Accept: 'application/json', Authorization: 'Bearer jwt-token' },
        cache: 'no-store',
      },
    );
  });

  it('deletes a submission with the bearer token', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: { id: 'submission-1' } }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(deleteSubmission('submission-1', 'jwt-token')).resolves.toEqual({
      data: { id: 'submission-1' },
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:4000/api/v1/submissions/submission-1',
      {
        method: 'DELETE',
        headers: { Accept: 'application/json', Authorization: 'Bearer jwt-token' },
        cache: 'no-store',
      },
    );
  });
});

describe('createSubmission and analyzeSubmission', () => {
  it('posts multipart form data with the bearer token and parses the detail', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(VALID_DETAIL, 201));
    vi.stubGlobal('fetch', fetchMock);
    const resume = new File(['%PDF-1.4'], 'resume.pdf', { type: 'application/pdf' });

    const result = await createSubmission({
      token: 'jwt-token',
      companyName: 'Northwind Labs',
      jobTitle: 'Senior Frontend Engineer',
      jobDescription: 'Full job description',
      resume,
    });

    expect(result).toEqual(VALID_DETAIL);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:4000/api/v1/submissions');
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({
      Accept: 'application/json',
      Authorization: 'Bearer jwt-token',
    });
    expect(init.cache).toBe('no-store');
    expect(init.body).toBeInstanceOf(FormData);
    const form = init.body as FormData;
    expect(form.get('companyName')).toBe('Northwind Labs');
    expect(form.get('jobTitle')).toBe('Senior Frontend Engineer');
    expect(form.get('jobDescription')).toBe('Full job description');
    expect(form.get('resume')).toBe(resume);
  });

  it('maps create errors and rejects an invalid create response', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(
          { error: { code: 'UNSUPPORTED_FILE', message: 'Upload a PDF or .docx resume.' } },
          422,
        ),
      )
      .mockResolvedValueOnce(jsonResponse({ data: { id: 'submission-1' } }, 201));
    vi.stubGlobal('fetch', fetchMock);
    const resume = new File(['%PDF-1.4'], 'resume.pdf', { type: 'application/pdf' });
    const params = {
      token: 'jwt-token',
      companyName: 'Northwind Labs',
      jobTitle: 'Senior Frontend Engineer',
      jobDescription: 'Full job description',
      resume,
    };

    await expect(createSubmission(params)).rejects.toMatchObject({
      status: 422,
      code: 'UNSUPPORTED_FILE',
      message: 'Upload a PDF or .docx resume.',
    });
    await expect(createSubmission(params)).rejects.toMatchObject({
      status: 500,
      code: 'INVALID_RESPONSE',
    });
  });

  it('posts to the analyze endpoint and parses the detail', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(VALID_DETAIL));
    vi.stubGlobal('fetch', fetchMock);

    await expect(analyzeSubmission('submission 1', 'jwt-token')).resolves.toEqual(VALID_DETAIL);
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:4000/api/v1/submissions/submission%201/analyze',
      {
        method: 'POST',
        headers: { Accept: 'application/json', Authorization: 'Bearer jwt-token' },
        cache: 'no-store',
      },
    );
  });

  it('maps analyze errors to ApiError', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        jsonResponse(
          { error: { code: 'ANALYSIS_TIMEOUT', message: 'Analysis took too long.' } },
          504,
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(analyzeSubmission('submission-1', 'jwt-token')).rejects.toMatchObject({
      status: 504,
      code: 'ANALYSIS_TIMEOUT',
      message: 'Analysis took too long.',
    });
  });
});

describe('getSubmissionFile', () => {
  it('fetches the file bytes with the bearer token', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(new Uint8Array([37, 80, 68, 70, 45]), {
        status: 200,
        headers: { 'Content-Type': 'application/pdf' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const blob = await getSubmissionFile({ id: 'submission 1', token: 'jwt-token' });

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:4000/api/v1/submissions/submission%201/file',
      {
        headers: {
          Accept:
            'application/pdf, application/vnd.openxmlformats-officedocument.wordprocessingml.document, */*',
          Authorization: 'Bearer jwt-token',
        },
        cache: 'no-store',
      },
    );
    expect(blob.type).toBe('application/pdf');
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(new Uint8Array([37, 80, 68, 70, 45]));
  });

  it('maps file endpoint errors to ApiError', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ error: { code: 'NOT_FOUND', message: 'Submission not found.' } }, 404),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(getSubmissionFile({ id: 'missing', token: 'jwt-token' })).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
      message: 'Submission not found.',
    });
  });
});

describe('apiGet and ApiError', () => {
  it('exposes status and code on ApiError', () => {
    const error = new ApiError(404, 'NOT_FOUND', 'Missing.');

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('ApiError');
    expect(error.status).toBe(404);
    expect(error.code).toBe('NOT_FOUND');
    expect(error.message).toBe('Missing.');
  });

  it('returns parsed data for a custom schema', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(VALID_RESPONSE));
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      apiGet('/api/v1/submissions', submissionsListResponseSchema, 'jwt-token'),
    ).resolves.toEqual(VALID_RESPONSE);
  });

  it('sends DELETE requests from apiDelete', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: { deleted: true } }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      apiDelete('/api/v1/account', deleteAccountResponseSchema, 'jwt-token'),
    ).resolves.toEqual({ data: { deleted: true } });
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:4000/api/v1/account',
      expect.objectContaining({ method: 'DELETE' }),
    );
  });
});
