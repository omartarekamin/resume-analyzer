import { z } from 'zod';
import { listSubmissionRows } from '../db/submissions.js';
import type { ListSubmissionsQuery } from '../schemas/submissions.js';
import type { SubmissionStatus } from '../db/schema.js';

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
