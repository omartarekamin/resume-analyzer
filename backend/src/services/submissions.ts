import { randomUUID } from 'node:crypto';
import { z } from 'zod';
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
} from '../db/submissions.js';
import type { FailureCode, Submission, SubmissionStatus } from '../db/schema.js';
import { AppError } from '../lib/app-error.js';
import { logError } from '../lib/logger.js';
import {
  analysisResultSchema,
  type AnalysisResult,
  type ExampleRewrite,
  type Feedback,
  type Keywords,
} from '../schemas/analysis.js';
import type { CreateSubmissionFields, ListSubmissionsQuery } from '../schemas/submissions.js';
import {
  ModelAnalysisError,
  runAnalysisModel,
  type AnalysisModelOutput,
  type ModelFailureCode,
} from './model.js';
import {
  DOCX_MIME_TYPE,
  extractResumeText,
  PDF_MIME_TYPE,
  validateResumeFile,
  type ResumeFileInput,
  type ResumeMimeType,
} from './resume.js';
import { deleteStoredObject, getStoredObject, putStoredObject } from './storage.js';

const STALE_ANALYSIS_MS = 2 * 60 * 1000;
export const MAX_STORAGE_BYTES_PER_USER = 100 * 1024 * 1024;
const STORAGE_QUOTA_MB = MAX_STORAGE_BYTES_PER_USER / (1024 * 1024);
const STORAGE_QUOTA_EXCEEDED_MESSAGE = `This upload would exceed your ${STORAGE_QUOTA_MB} MB storage quota. Delete a submission and try again.`;
const ANALYSIS_IN_PROGRESS_MESSAGE = 'This submission is already being analyzed.';
const ANALYSIS_ALREADY_COMPLETE_MESSAGE = 'This submission has already been analyzed.';
const ANALYSIS_FAILED_MESSAGE = 'The analysis could not be completed. Try again.';
const ANALYSIS_TIMEOUT_MESSAGE = 'The analysis took too long. Try again.';
const EXTRACTION_FAILED_MESSAGE = 'Could not analyze the resume. Try again.';

const atsScoreSchema = z.object({
  feedback: z.object({
    ATS: z.object({
      score: z.number().int().min(0).max(100),
    }),
  }),
});

export interface SubmissionListItem {
  id: string;
  companyName: string;
  jobTitle: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  status: SubmissionStatus;
  overallScore: number | null;
  atsScore: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface SubmissionsListPage {
  items: SubmissionListItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface SubmissionFile {
  bytes: Uint8Array;
  fileName: string;
  mimeType: string;
}

export interface SubmissionDetail {
  id: string;
  companyName: string;
  jobTitle: string;
  jobDescription: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  status: SubmissionStatus;
  failureCode: FailureCode | null;
  analyzingStartedAt: string | null;
  createdAt: string;
  updatedAt: string;
  feedback: Feedback | null;
  keywords: Keywords | null;
  exampleRewrites: ExampleRewrite[] | null;
}

export interface CreateSubmissionInput extends CreateSubmissionFields {
  resume: ResumeFileInput;
}

export function buildSearchPattern(q: string | undefined): string | null {
  const trimmed = q?.trim();
  if (!trimmed) {
    return null;
  }

  return `%${trimmed.replace(/[\\%_]/g, '\\$&')}%`;
}

function readAtsScore(result: unknown): number | null {
  const parsed = atsScoreSchema.safeParse(result);
  return parsed.success ? parsed.data.feedback.ATS.score : null;
}

function parseStoredResult(status: SubmissionStatus, result: unknown): AnalysisResult | null {
  if (status !== 'complete') {
    return null;
  }
  const parsed = analysisResultSchema.safeParse(result);
  return parsed.success ? parsed.data : null;
}

function mapSubmissionDetail(row: {
  id: string;
  companyName: string;
  jobTitle: string;
  jobDescription: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  status: SubmissionStatus;
  failureCode: FailureCode | null;
  analyzingStartedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  result: unknown;
}): SubmissionDetail {
  const result = parseStoredResult(row.status, row.result);

  return {
    id: row.id,
    companyName: row.companyName,
    jobTitle: row.jobTitle,
    jobDescription: row.jobDescription,
    fileName: row.fileName,
    fileSize: row.fileSize,
    mimeType: row.mimeType,
    status: row.status,
    failureCode: row.status === 'failed' ? row.failureCode : null,
    analyzingStartedAt:
      row.status === 'analyzing' ? (row.analyzingStartedAt?.toISOString() ?? null) : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    feedback: result?.feedback ?? null,
    keywords: result?.keywords ?? null,
    exampleRewrites: result?.exampleRewrites ?? null,
  };
}

function mapCreatedSubmission(row: Submission): SubmissionDetail {
  return mapSubmissionDetail({ ...row, result: null });
}

export async function listSubmissionsForUser(
  userId: string,
  query: ListSubmissionsQuery,
): Promise<SubmissionsListPage> {
  const offset = (query.page - 1) * query.limit;
  const { rows, total } = await listSubmissionRows({
    userId,
    searchPattern: buildSearchPattern(query.q),
    limit: query.limit,
    offset,
  });

  const items = rows.map((row): SubmissionListItem => {
    const isComplete = row.status === 'complete';
    return {
      id: row.id,
      companyName: row.companyName,
      jobTitle: row.jobTitle,
      fileName: row.fileName,
      fileSize: row.fileSize,
      mimeType: row.mimeType,
      status: row.status,
      overallScore: isComplete ? row.overallScore : null,
      atsScore: isComplete ? readAtsScore(row.result) : null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  });

  return {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

export async function getSubmissionForUser(
  userId: string,
  submissionId: string,
): Promise<SubmissionDetail> {
  await failStaleSubmissionRow(userId, submissionId, new Date(Date.now() - STALE_ANALYSIS_MS));
  const row = await getSubmissionDetailRow(userId, submissionId);
  if (!row) {
    throw new AppError(404, 'NOT_FOUND', 'Submission not found.');
  }

  return mapSubmissionDetail(row);
}

const uploadLocks = new Map<string, Promise<void>>();

async function withUserUploadLock<T>(userId: string, task: () => Promise<T>): Promise<T> {
  const previous = uploadLocks.get(userId) ?? Promise.resolve();
  const run = previous.then(task);
  const tail = run.then(
    () => undefined,
    () => undefined,
  );
  uploadLocks.set(userId, tail);

  try {
    return await run;
  } finally {
    if (uploadLocks.get(userId) === tail) {
      uploadLocks.delete(userId);
    }
  }
}

export async function createSubmissionForUser(
  userId: string,
  input: CreateSubmissionInput,
): Promise<SubmissionDetail> {
  const validated = validateResumeFile(input.resume);

  return withUserUploadLock(userId, async () => {
    const usedBytes = await getUserStorageBytes(userId);
    const fileSize = input.resume.bytes.byteLength;
    if (usedBytes + fileSize > MAX_STORAGE_BYTES_PER_USER) {
      throw new AppError(422, 'STORAGE_QUOTA_EXCEEDED', STORAGE_QUOTA_EXCEEDED_MESSAGE);
    }

    await extractResumeText(input.resume.bytes, validated.mimeType);

    const fileKey = `${userId}/${randomUUID()}.${validated.extension}`;
    await putStoredObject(fileKey, input.resume.bytes, validated.mimeType);

    try {
      const row = await createSubmissionRow({
        userId,
        companyName: input.companyName,
        jobTitle: input.jobTitle,
        jobDescription: input.jobDescription,
        fileKey,
        fileName: input.resume.fileName,
        fileSize,
        mimeType: validated.mimeType,
      });
      return mapCreatedSubmission(row);
    } catch (error) {
      try {
        await deleteStoredObject(fileKey);
      } catch {
        logError('failed to delete uploaded resume after metadata failure', {
          errorName: error instanceof Error ? error.name : 'UnknownError',
        });
      }
      throw error;
    }
  });
}

export async function deleteSubmissionForUser(userId: string, submissionId: string): Promise<void> {
  const row = await getSubmissionFileRow(userId, submissionId);
  if (!row) {
    throw new AppError(404, 'NOT_FOUND', 'Submission not found.');
  }

  await deleteStoredObject(row.fileKey);
  await deleteSubmissionRow(userId, submissionId);
}

export async function getSubmissionFileForUser(
  userId: string,
  submissionId: string,
): Promise<SubmissionFile> {
  const row = await getSubmissionFileRow(userId, submissionId);
  if (!row) {
    throw new AppError(404, 'NOT_FOUND', 'Submission not found.');
  }

  const bytes = await getStoredObject(row.fileKey);
  return { bytes, fileName: row.fileName, mimeType: row.mimeType };
}

function toResumeMimeType(mimeType: string): ResumeMimeType {
  if (mimeType === PDF_MIME_TYPE || mimeType === DOCX_MIME_TYPE) {
    return mimeType;
  }
  throw new AppError(422, 'UNSUPPORTED_FILE', 'Upload a PDF or .docx resume.');
}

async function markAnalysisFailed(
  userId: string,
  submissionId: string,
  failureCode: FailureCode,
): Promise<void> {
  try {
    await markSubmissionFailed(userId, submissionId, failureCode);
  } catch (error) {
    logError('failed to mark analysis failed', {
      submissionId,
      failureCode,
      errorName: error instanceof Error ? error.name : 'UnknownError',
    });
  }
}

function modelFailureToAppError(failureCode: ModelFailureCode): AppError {
  if (failureCode === 'timeout') {
    return new AppError(504, 'ANALYSIS_TIMEOUT', ANALYSIS_TIMEOUT_MESSAGE);
  }
  return new AppError(502, 'ANALYSIS_FAILED', ANALYSIS_FAILED_MESSAGE);
}

async function throwAnalysisConflict(userId: string, submissionId: string): Promise<never> {
  const row = await getSubmissionDetailRow(userId, submissionId);
  if (!row) {
    throw new AppError(404, 'NOT_FOUND', 'Submission not found.');
  }
  if (row.status === 'complete') {
    throw new AppError(409, 'ANALYSIS_ALREADY_COMPLETE', ANALYSIS_ALREADY_COMPLETE_MESSAGE);
  }
  throw new AppError(409, 'ANALYSIS_IN_PROGRESS', ANALYSIS_IN_PROGRESS_MESSAGE);
}

async function extractStoredResumeText(row: {
  fileKey: string;
  mimeType: string;
}): Promise<string> {
  try {
    const bytes = await getStoredObject(row.fileKey);
    return await extractResumeText(bytes, toResumeMimeType(row.mimeType));
  } catch {
    throw new AppError(502, 'ANALYSIS_FAILED', EXTRACTION_FAILED_MESSAGE);
  }
}

export async function analyzeSubmissionForUser(
  userId: string,
  submissionId: string,
): Promise<SubmissionDetail> {
  const row = await getSubmissionDetailRow(userId, submissionId);
  if (!row) {
    throw new AppError(404, 'NOT_FOUND', 'Submission not found.');
  }
  if (row.status === 'complete') {
    throw new AppError(409, 'ANALYSIS_ALREADY_COMPLETE', ANALYSIS_ALREADY_COMPLETE_MESSAGE);
  }
  if (row.status === 'analyzing') {
    throw new AppError(409, 'ANALYSIS_IN_PROGRESS', ANALYSIS_IN_PROGRESS_MESSAGE);
  }

  const moved = await markSubmissionAnalyzing(userId, submissionId, new Date());
  if (!moved) {
    return throwAnalysisConflict(userId, submissionId);
  }

  let resumeText: string;
  try {
    resumeText = await extractStoredResumeText(row);
  } catch (error) {
    await markAnalysisFailed(userId, submissionId, 'extraction_failed');
    throw error;
  }

  let output: AnalysisModelOutput;
  try {
    output = await runAnalysisModel({
      submissionId,
      resumeText,
      jobDescription: row.jobDescription,
    });
  } catch (error) {
    const failureCode = error instanceof ModelAnalysisError ? error.failureCode : 'provider_error';
    await markAnalysisFailed(userId, submissionId, failureCode);
    throw modelFailureToAppError(failureCode);
  }

  const saved = await saveAnalysisResultRow(
    userId,
    submissionId,
    output.result,
    output.promptVersion,
    output.model,
  );
  if (!saved) {
    throw new AppError(404, 'NOT_FOUND', 'Submission not found.');
  }

  return getSubmissionForUser(userId, submissionId);
}

export async function recoverInterruptedAnalyses(): Promise<void> {
  await recoverInterruptedSubmissionRows();
}
