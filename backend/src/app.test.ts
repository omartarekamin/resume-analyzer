import type { Server } from 'node:http';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from './app.js';
import { MAX_CONCURRENT_ANALYSES, MAX_CONCURRENT_UPLOADS } from './middleware/concurrency.js';
import {
  analyzeDailyRateLimit,
  analyzeHourlyRateLimit,
  uploadIpRateLimit,
  uploadUserRateLimit,
} from './middleware/rate-limit.js';

const SUBMISSION_ID = '00000000-0000-4000-8000-000000000001';

function createUploadForm(): FormData {
  const form = new FormData();
  form.set('companyName', 'Northwind Labs');
  form.set('jobTitle', 'Senior Frontend Engineer');
  form.set('jobDescription', 'A detailed job description for the role.');
  form.set('resume', new File(['%PDF-1.7'], 'resume.pdf', { type: 'application/pdf' }));
  return form;
}

const mocks = vi.hoisted(() => {
  process.env.FRONTEND_ORIGIN = 'http://localhost:3000';
  process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/test';
  process.env.NEON_AUTH_BASE_URL = 'https://auth.example.com';

  return {
    createRemoteJWKSet: vi.fn(() => 'jwks'),
    jwtVerify: vi.fn(),
    listSubmissionsForUser: vi.fn(),
    getSubmissionForUser: vi.fn(),
    deleteSubmissionForUser: vi.fn(),
    getSubmissionFileForUser: vi.fn(),
    deleteAccountForUser: vi.fn(),
    createSubmissionForUser: vi.fn(),
    analyzeSubmissionForUser: vi.fn(),
  };
});

vi.mock('jose', () => ({
  createRemoteJWKSet: mocks.createRemoteJWKSet,
  jwtVerify: mocks.jwtVerify,
}));

vi.mock('./services/submissions.js', () => ({
  listSubmissionsForUser: mocks.listSubmissionsForUser,
  getSubmissionForUser: mocks.getSubmissionForUser,
  deleteSubmissionForUser: mocks.deleteSubmissionForUser,
  getSubmissionFileForUser: mocks.getSubmissionFileForUser,
  createSubmissionForUser: mocks.createSubmissionForUser,
  analyzeSubmissionForUser: mocks.analyzeSubmissionForUser,
}));

vi.mock('./services/account.js', () => ({
  deleteAccountForUser: mocks.deleteAccountForUser,
}));

describe('API routes', () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    server = app.listen(0);
    await new Promise<void>((resolve) => {
      server.once('listening', () => resolve());
    });
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Expected the test server to use a TCP port.');
    }
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    await analyzeHourlyRateLimit.resetKey('analysis:user-1');
    await analyzeDailyRateLimit.resetKey('analysis:user-1');
    await uploadUserRateLimit.resetKey('upload:user:user-1');
    for (const ip of ['198.51.100.10', '203.0.113.10', '203.0.113.20', '203.0.113.30']) {
      await uploadIpRateLimit.resetKey(`upload:ip:${ip}`);
    }
    mocks.jwtVerify.mockResolvedValue({ payload: { sub: 'user-1' } });
    mocks.createSubmissionForUser.mockResolvedValue({ id: 'submission-1', status: 'pending' });
    mocks.analyzeSubmissionForUser.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      status: 'complete',
    });
    mocks.listSubmissionsForUser.mockResolvedValue({
      items: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });
    mocks.getSubmissionForUser.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      companyName: 'Northwind Labs',
      jobTitle: 'Senior Frontend Engineer',
      jobDescription: 'Full job description',
      fileName: 'jordan-lee-resume.pdf',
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
    });
    mocks.deleteSubmissionForUser.mockResolvedValue(undefined);
    mocks.getSubmissionFileForUser.mockResolvedValue({
      bytes: new TextEncoder().encode('%PDF-1.4'),
      fileName: 'jordan-lee-resume.pdf',
      mimeType: 'application/pdf',
    });
    mocks.deleteAccountForUser.mockResolvedValue(undefined);
  });

  it('returns the health status without auth', async () => {
    const response = await fetch(`${baseUrl}/api/health`);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ data: { status: 'ok' } });
  });

  it('requires authentication to list submissions', async () => {
    const response = await fetch(`${baseUrl}/api/v1/submissions`);

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: { code: 'UNAUTHORIZED', message: 'Log in to continue.' },
    });
  });

  it('lists the authenticated user submissions', async () => {
    const response = await fetch(`${baseUrl}/api/v1/submissions?q=Northwind&page=2&limit=10`, {
      headers: { Authorization: 'Bearer valid-token' },
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      data: {
        items: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
      },
    });
    expect(mocks.jwtVerify).toHaveBeenCalledWith(
      'valid-token',
      'jwks',
      expect.objectContaining({
        algorithms: ['EdDSA'],
        issuer: 'https://auth.example.com',
        audience: 'https://auth.example.com',
      }),
    );
    expect(mocks.listSubmissionsForUser).toHaveBeenCalledWith('user-1', {
      q: 'Northwind',
      page: 2,
      limit: 10,
    });
  });

  it('rejects invalid list query parameters', async () => {
    const response = await fetch(`${baseUrl}/api/v1/submissions?limit=100`, {
      headers: { Authorization: 'Bearer valid-token' },
    });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: { code: 'VALIDATION_ERROR', message: 'The request is invalid.' },
    });
  });

  it('creates a submission from multipart form data', async () => {
    const form = new FormData();
    form.set('companyName', 'Northwind Labs');
    form.set('jobTitle', 'Senior Frontend Engineer');
    form.set('jobDescription', 'A detailed job description for the role.');
    form.set('resume', new File(['%PDF-1.7'], 'resume.pdf', { type: 'application/pdf' }));

    const response = await fetch(`${baseUrl}/api/v1/submissions`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-token', 'X-Forwarded-For': '198.51.100.10' },
      body: form,
    });

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({
      data: { id: 'submission-1', status: 'pending' },
    });
    const createCall = mocks.createSubmissionForUser.mock.calls[0] as [
      string,
      {
        companyName: string;
        jobTitle: string;
        jobDescription: string;
        resume: { bytes: unknown; fileName: string; mimeType: string };
      },
    ];
    expect(createCall[0]).toBe('user-1');
    expect(createCall[1]).toMatchObject({
      companyName: 'Northwind Labs',
      jobTitle: 'Senior Frontend Engineer',
      jobDescription: 'A detailed job description for the role.',
      resume: {
        fileName: 'resume.pdf',
        mimeType: 'application/pdf',
      },
    });
    expect(createCall[1].resume.bytes).toBeInstanceOf(Uint8Array);
  });

  it('validates create submissions and maps size and upload errors', async () => {
    const form = new FormData();
    form.set('companyName', 'Northwind Labs');
    form.set('jobTitle', 'Senior Frontend Engineer');
    form.set('jobDescription', 'A detailed job description for the role.');
    form.set('resume', new File(['%PDF-1.7'], 'resume.pdf', { type: 'application/pdf' }));

    const missingResume = new FormData();
    for (const [key, value] of form.entries()) {
      if (key !== 'resume') {
        missingResume.set(key, value);
      }
    }
    const missingResponse = await fetch(`${baseUrl}/api/v1/submissions`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-token', 'X-Forwarded-For': '198.51.100.10' },
      body: missingResume,
    });
    expect(missingResponse.status).toBe(400);
    await expect(missingResponse.json()).resolves.toMatchObject({
      error: { code: 'VALIDATION_ERROR' },
    });

    const plainResponse = await fetch(`${baseUrl}/api/v1/submissions`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-token',
        'Content-Type': 'application/json',
        'X-Forwarded-For': '198.51.100.10',
      },
      body: JSON.stringify({ companyName: 'Northwind Labs' }),
    });
    expect(plainResponse.status).toBe(400);
    expect(mocks.createSubmissionForUser).not.toHaveBeenCalled();
  });

  it('enforces the per-user hourly upload limit', async () => {
    const upload = () =>
      fetch(`${baseUrl}/api/v1/submissions`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-token', 'X-Forwarded-For': '203.0.113.10' },
        body: createUploadForm(),
      });

    for (let attempt = 0; attempt < 10; attempt += 1) {
      expect((await upload()).status).toBe(201);
    }

    const limited = await upload();
    expect(limited.status).toBe(429);
    await expect(limited.json()).resolves.toEqual({
      error: {
        code: 'RATE_LIMITED',
        message: 'You can upload 10 resumes per hour. Try again later.',
      },
    });
    expect(mocks.createSubmissionForUser).toHaveBeenCalledTimes(10);
  });

  it('enforces the per-IP hourly upload limit across different users', async () => {
    mocks.jwtVerify.mockImplementation((token: unknown) =>
      Promise.resolve({ payload: { sub: `ip-${String(token)}` } }),
    );
    const upload = (index: number) =>
      fetch(`${baseUrl}/api/v1/submissions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ip-user-${index}`, 'X-Forwarded-For': '203.0.113.20' },
        body: createUploadForm(),
      });

    for (let index = 0; index < 30; index += 1) {
      expect((await upload(index)).status).toBe(201);
    }

    const limited = await upload(30);
    expect(limited.status).toBe(429);
    await expect(limited.json()).resolves.toEqual({
      error: {
        code: 'RATE_LIMITED',
        message: 'You can upload 30 resumes per hour from this network. Try again later.',
      },
    });
    expect(mocks.createSubmissionForUser).toHaveBeenCalledTimes(30);
  });

  it('returns 503 when both upload slots are busy', async () => {
    const releases: (() => void)[] = [];
    mocks.createSubmissionForUser.mockImplementation(
      () =>
        new Promise((resolve) => {
          releases.push(() => resolve({ id: SUBMISSION_ID, status: 'pending' }));
        }),
    );
    const upload = () =>
      fetch(`${baseUrl}/api/v1/submissions`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-token', 'X-Forwarded-For': '203.0.113.30' },
        body: createUploadForm(),
      });

    const first = upload();
    const second = upload();
    await vi.waitFor(() => expect(releases).toHaveLength(MAX_CONCURRENT_UPLOADS));

    const busy = await upload();
    expect(busy.status).toBe(503);
    expect(busy.headers.get('retry-after')).toBe('10');
    await expect(busy.json()).resolves.toEqual({
      error: {
        code: 'SERVER_BUSY',
        message: 'The upload service is busy. Try again in a moment.',
      },
    });

    for (const release of releases) {
      release();
    }
    const completed = await Promise.all([first, second]);
    expect(completed.map((response) => response.status)).toEqual([201, 201]);
  });

  it('returns 503 when both analysis slots are busy', async () => {
    const releases: (() => void)[] = [];
    mocks.analyzeSubmissionForUser.mockImplementation(
      () =>
        new Promise((resolve) => {
          releases.push(() => resolve({ id: SUBMISSION_ID, status: 'complete' }));
        }),
    );
    const analyze = () =>
      fetch(`${baseUrl}/api/v1/submissions/${SUBMISSION_ID}/analyze`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-token' },
      });

    const first = analyze();
    const second = analyze();
    await vi.waitFor(() => expect(releases).toHaveLength(MAX_CONCURRENT_ANALYSES));

    const busy = await analyze();
    expect(busy.status).toBe(503);
    await expect(busy.json()).resolves.toEqual({
      error: {
        code: 'SERVER_BUSY',
        message: 'The analysis service is busy. Try again in a moment.',
      },
    });

    for (const release of releases) {
      release();
    }
    const completed = await Promise.all([first, second]);
    expect(completed.map((response) => response.status)).toEqual([200, 200]);
  });

  it('analyzes an owned submission and enforces the hourly rate limit', async () => {
    const submissionId = '00000000-0000-4000-8000-000000000001';
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await fetch(`${baseUrl}/api/v1/submissions/${submissionId}/analyze`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-token' },
      });
      expect(response.status).toBe(200);
    }

    const limited = await fetch(`${baseUrl}/api/v1/submissions/${submissionId}/analyze`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-token' },
    });
    expect(limited.status).toBe(429);
    await expect(limited.json()).resolves.toEqual({
      error: {
        code: 'RATE_LIMITED',
        message: 'You can run 5 analyses per hour. Try again later.',
      },
    });
    expect(mocks.analyzeSubmissionForUser).toHaveBeenCalledTimes(5);
    expect(mocks.analyzeSubmissionForUser).toHaveBeenCalledWith('user-1', submissionId);
  });

  it('requires authentication to create or analyze submissions', async () => {
    const createResponse = await fetch(`${baseUrl}/api/v1/submissions`, { method: 'POST' });
    expect(createResponse.status).toBe(401);

    const analyzeResponse = await fetch(
      `${baseUrl}/api/v1/submissions/00000000-0000-4000-8000-000000000001/analyze`,
      { method: 'POST' },
    );
    expect(analyzeResponse.status).toBe(401);
    expect(mocks.createSubmissionForUser).not.toHaveBeenCalled();
    expect(mocks.analyzeSubmissionForUser).not.toHaveBeenCalled();
  });

  it('returns an owned submission detail and deletes it', async () => {
    const submissionId = '00000000-0000-4000-8000-000000000001';
    const detailResponse = await fetch(`${baseUrl}/api/v1/submissions/${submissionId}`, {
      headers: { Authorization: 'Bearer valid-token' },
    });

    expect(detailResponse.status).toBe(200);
    await expect(detailResponse.json()).resolves.toMatchObject({
      data: { id: submissionId, companyName: 'Northwind Labs' },
    });
    expect(mocks.getSubmissionForUser).toHaveBeenCalledWith('user-1', submissionId);

    const deleteResponse = await fetch(`${baseUrl}/api/v1/submissions/${submissionId}`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer valid-token' },
    });
    expect(deleteResponse.status).toBe(200);
    await expect(deleteResponse.json()).resolves.toEqual({ data: { id: submissionId } });
    expect(mocks.deleteSubmissionForUser).toHaveBeenCalledWith('user-1', submissionId);
  });

  it('requires authentication and a valid id for submission detail and delete', async () => {
    const response = await fetch(`${baseUrl}/api/v1/submissions/not-a-uuid`, {
      headers: { Authorization: 'Bearer valid-token' },
    });
    expect(response.status).toBe(400);
    expect(mocks.getSubmissionForUser).not.toHaveBeenCalled();

    const unauthenticated = await fetch(
      `${baseUrl}/api/v1/submissions/00000000-0000-4000-8000-000000000001`,
      { method: 'DELETE' },
    );
    expect(unauthenticated.status).toBe(401);
    expect(mocks.deleteSubmissionForUser).not.toHaveBeenCalled();
  });

  it('streams an owned resume file with inline preview headers', async () => {
    const submissionId = '00000000-0000-4000-8000-000000000001';
    const response = await fetch(`${baseUrl}/api/v1/submissions/${submissionId}/file`, {
      headers: { Authorization: 'Bearer valid-token' },
    });

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/pdf');
    expect(response.headers.get('content-disposition')).toBe(
      'inline; filename="jordan-lee-resume.pdf"',
    );
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    await expect(response.text()).resolves.toBe('%PDF-1.4');
    expect(mocks.getSubmissionFileForUser).toHaveBeenCalledWith('user-1', submissionId);
  });

  it('requires authentication to delete the account', async () => {
    const response = await fetch(`${baseUrl}/api/v1/account`, { method: 'DELETE' });

    expect(response.status).toBe(401);
    expect(mocks.deleteAccountForUser).not.toHaveBeenCalled();
  });

  it('deletes the authenticated user account', async () => {
    const response = await fetch(`${baseUrl}/api/v1/account`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer valid-token' },
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ data: { deleted: true } });
    expect(mocks.deleteAccountForUser).toHaveBeenCalledWith('user-1');
  });

  it('answers CORS preflight requests for the configured frontend origin', async () => {
    const response = await fetch(`${baseUrl}/api/v1/submissions`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'http://localhost:3000',
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Headers': 'authorization',
      },
    });

    expect(response.status).toBe(204);
    expect(response.headers.get('access-control-allow-origin')).toBe('http://localhost:3000');
    expect(response.headers.get('access-control-allow-headers')).toBe(
      'Authorization, Content-Type',
    );
  });

  it('returns a JSON not-found response for unknown routes', async () => {
    const response = await fetch(`${baseUrl}/api/v1/unknown`);

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: { code: 'NOT_FOUND', message: 'The requested resource was not found.' },
    });
  });
});
