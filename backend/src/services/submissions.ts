import { z } from 'zod';
import {
  deleteSubmissionRow,
  getSubmissionDetailRow,
  getSubmissionFileRow,
  listSubmissionRows,
} from '../db/submissions.js';
import { AppError } from '../lib/app-error.js';
import {
  analysisResultSchema,
  type ExampleRewrite,
  type Feedback,
  type Keywords,
} from '../schemas/analysis.js';
import type { ListSubmissionsQuery } from '../schemas/submissions.js';
import type { FailureCode, SubmissionStatus } from '../db/schema.js';
import { deleteStoredObject, getStoredObject } from './storage.js';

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
  const row = await getSubmissionDetailRow(userId, submissionId);
  if (!row) {
    throw new AppError(404, 'NOT_FOUND', 'Submission not found.');
  }

  const parsedResult =
    row.status === 'complete' ? analysisResultSchema.safeParse(row.result) : null;
  const result = parsedResult?.success ? parsedResult.data : null;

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
