import { and, count, desc, eq, ilike, or, type SQL } from 'drizzle-orm';
import { db } from './client.js';
import { analysisResults, submissions, type FailureCode, type SubmissionStatus } from './schema.js';

export interface ListSubmissionRowsParams {
  userId: string;
  searchPattern: string | null;
  limit: number;
  offset: number;
}

export interface SubmissionListRow {
  id: string;
  companyName: string;
  jobTitle: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  status: SubmissionStatus;
  createdAt: Date;
  updatedAt: Date;
  overallScore: number | null;
  result: unknown;
}

export interface SubmissionRowsPage {
  rows: SubmissionListRow[];
  total: number;
}

export interface SubmissionFileRow {
  fileKey: string;
  fileName: string;
  mimeType: string;
}

export interface SubmissionDetailRow {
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
}

function buildWhere(userId: string, searchPattern: string | null): SQL | undefined {
  const conditions: SQL[] = [eq(submissions.userId, userId)];

  if (searchPattern) {
    const searchCondition = or(
      ilike(submissions.companyName, searchPattern),
      ilike(submissions.jobTitle, searchPattern),
    );
    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  return and(...conditions);
}

export async function listSubmissionRows({
  userId,
  searchPattern,
  limit,
  offset,
}: ListSubmissionRowsParams): Promise<SubmissionRowsPage> {
  const where = buildWhere(userId, searchPattern);

  const rows = await db
    .select({
      id: submissions.id,
      companyName: submissions.companyName,
      jobTitle: submissions.jobTitle,
      fileName: submissions.fileName,
      fileSize: submissions.fileSize,
      mimeType: submissions.mimeType,
      status: submissions.status,
      createdAt: submissions.createdAt,
      updatedAt: submissions.updatedAt,
      overallScore: analysisResults.overallScore,
      result: analysisResults.result,
    })
    .from(submissions)
    .leftJoin(analysisResults, eq(analysisResults.submissionId, submissions.id))
    .where(where)
    .orderBy(desc(submissions.createdAt), desc(submissions.id))
    .limit(limit)
    .offset(offset);

  const totalRows = await db.select({ total: count() }).from(submissions).where(where);
  const total = totalRows[0]?.total ?? 0;

  return { rows, total };
}

export async function getSubmissionFileRow(
  userId: string,
  submissionId: string,
): Promise<SubmissionFileRow | null> {
  const rows = await db
    .select({
      fileKey: submissions.fileKey,
      fileName: submissions.fileName,
      mimeType: submissions.mimeType,
    })
    .from(submissions)
    .where(and(eq(submissions.id, submissionId), eq(submissions.userId, userId)))
    .limit(1);

  return rows[0] ?? null;
}

export async function getSubmissionDetailRow(
  userId: string,
  submissionId: string,
): Promise<SubmissionDetailRow | null> {
  const rows = await db
    .select({
      id: submissions.id,
      companyName: submissions.companyName,
      jobTitle: submissions.jobTitle,
      jobDescription: submissions.jobDescription,
      fileName: submissions.fileName,
      fileSize: submissions.fileSize,
      mimeType: submissions.mimeType,
      status: submissions.status,
      failureCode: submissions.failureCode,
      analyzingStartedAt: submissions.analyzingStartedAt,
      createdAt: submissions.createdAt,
      updatedAt: submissions.updatedAt,
      result: analysisResults.result,
    })
    .from(submissions)
    .leftJoin(analysisResults, eq(analysisResults.submissionId, submissions.id))
    .where(and(eq(submissions.id, submissionId), eq(submissions.userId, userId)))
    .limit(1);

  return rows[0] ?? null;
}

export async function deleteSubmissionRow(userId: string, submissionId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.delete(analysisResults).where(eq(analysisResults.submissionId, submissionId));
    await tx
      .delete(submissions)
      .where(and(eq(submissions.id, submissionId), eq(submissions.userId, userId)));
  });
}
