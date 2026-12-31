import { z } from 'zod';
import { API_ENDPOINTS } from '@/lib/api-endpoints';
import {
  deleteAccountResponseSchema,
  deleteSubmissionResponseSchema,
  submissionDetailResponseSchema,
  submissionsListResponseSchema,
  type DeleteAccountResponse,
  type DeleteSubmissionResponse,
  type SubmissionDetailResponse,
  type SubmissionsListResponse,
} from '@/lib/schemas';

const FALLBACK_ERROR_MESSAGE = 'Something went wrong. Try again.';
const UNEXPECTED_RESPONSE_MESSAGE = 'Received an unexpected response from the server.';
const FILE_ACCEPT =
  'application/pdf, application/vnd.openxmlformats-officedocument.wordprocessingml.document, */*';

const errorEnvelopeSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
  }),
});

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

function getApiBaseUrl(): string {
  const parsed = z.url().safeParse(process.env.NEXT_PUBLIC_API_URL);
  if (!parsed.success) {
    throw new ApiError(500, 'CONFIG_ERROR', 'The API URL is not configured.');
  }
  return parsed.data.replace(/\/+$/, '');
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function readApiError(response: Response): Promise<ApiError> {
  const payload = await readJson(response);
  const parsedError = errorEnvelopeSchema.safeParse(payload);
  if (parsedError.success) {
    return new ApiError(
      response.status,
      parsedError.data.error.code,
      parsedError.data.error.message,
    );
  }
  return new ApiError(response.status, 'REQUEST_FAILED', FALLBACK_ERROR_MESSAGE);
}

async function apiRequest<T>(
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  schema: z.ZodType<T>,
  token: string,
  body?: BodyInit,
): Promise<T> {
  const init: RequestInit = {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    cache: 'no-store',
  };
  if (method !== 'GET') {
    init.method = method;
  }
  if (body !== undefined) {
    init.body = body;
  }
  const response = await fetch(`${getApiBaseUrl()}${path}`, init);

  if (!response.ok) {
    throw await readApiError(response);
  }

  const payload = await readJson(response);
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new ApiError(500, 'INVALID_RESPONSE', UNEXPECTED_RESPONSE_MESSAGE);
  }
  return parsed.data;
}

export function apiGet<T>(path: string, schema: z.ZodType<T>, token: string): Promise<T> {
  return apiRequest('GET', path, schema, token);
}

export function apiDelete<T>(path: string, schema: z.ZodType<T>, token: string): Promise<T> {
  return apiRequest('DELETE', path, schema, token);
}

function apiPost<T>(
  path: string,
  schema: z.ZodType<T>,
  token: string,
  body?: BodyInit,
): Promise<T> {
  return apiRequest('POST', path, schema, token, body);
}

export interface CreateSubmissionParams {
  token: string;
  companyName: string;
  jobTitle: string;
  jobDescription: string;
  resume: File;
}

export function createSubmission({
  token,
  companyName,
  jobTitle,
  jobDescription,
  resume,
}: CreateSubmissionParams): Promise<SubmissionDetailResponse> {
  const form = new FormData();
  form.set('companyName', companyName);
  form.set('jobTitle', jobTitle);
  form.set('jobDescription', jobDescription);
  form.set('resume', resume);
  return apiPost(API_ENDPOINTS.submissions, submissionDetailResponseSchema, token, form);
}

export function analyzeSubmission(id: string, token: string): Promise<SubmissionDetailResponse> {
  return apiPost(API_ENDPOINTS.submissionAnalyze(id), submissionDetailResponseSchema, token);
}

export interface ListSubmissionsParams {
  token: string;
  q?: string;
  page?: number;
  limit?: number;
}

export function listSubmissions({
  token,
  ...params
}: ListSubmissionsParams): Promise<SubmissionsListResponse> {
  const search = new URLSearchParams();
  const trimmedQ = params.q?.trim();
  if (trimmedQ) {
    search.set('q', trimmedQ);
  }
  if (params.page !== undefined) {
    search.set('page', String(params.page));
  }
  if (params.limit !== undefined) {
    search.set('limit', String(params.limit));
  }
  const query = search.toString();
  return apiGet(
    `${API_ENDPOINTS.submissions}${query ? `?${query}` : ''}`,
    submissionsListResponseSchema,
    token,
  );
}

export function getSubmission(id: string, token: string): Promise<SubmissionDetailResponse> {
  return apiGet(API_ENDPOINTS.submission(id), submissionDetailResponseSchema, token);
}

export function deleteSubmission(id: string, token: string): Promise<DeleteSubmissionResponse> {
  return apiDelete(API_ENDPOINTS.submission(id), deleteSubmissionResponseSchema, token);
}

export function deleteAccount(token: string): Promise<DeleteAccountResponse> {
  return apiDelete(API_ENDPOINTS.account, deleteAccountResponseSchema, token);
}

export interface GetSubmissionFileParams {
  id: string;
  token: string;
}

export async function getSubmissionFile({ id, token }: GetSubmissionFileParams): Promise<Blob> {
  const response = await fetch(`${getApiBaseUrl()}${API_ENDPOINTS.submissionFile(id)}`, {
    headers: {
      Accept: FILE_ACCEPT,
      Authorization: `Bearer ${token}`,
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    throw await readApiError(response);
  }
  return response.blob();
}
