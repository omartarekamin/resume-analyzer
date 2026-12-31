import { and, count, desc, eq, ilike, inArray, lt, or, sql, type SQL } from 'drizzle-orm';
import { db } from './client.js';
import {
  analysisResults,
  submissions,
  type FailureCode,
  type Submission,
  type SubmissionStatus,
} from './schema.js';
import type { AnalysisResult } from '../schemas/analysis.js';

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
  fileKey: string;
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

export interface CreateSubmissionRowInput {
  userId: string;
  companyName: string;
  jobTitle: string;
  jobDescription: string;
  fileKey: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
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

export async function getUserStorageBytes(userId: string): Promise<number> {
  const rows = await db
    .select({ total: sql<string>`coalesce(sum(${submissions.fileSize}), 0)` })
    .from(submissions)
    .where(eq(submissions.userId, userId));

  return Number(rows[0]?.total ?? 0);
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
      fileKey: submissions.fileKey,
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

export async function createSubmissionRow(input: CreateSubmissionRowInput): Promise<Submission> {
  const rows = await db.insert(submissions).values(input).returning();
  const row = rows[0];
  if (!row) {
    throw new Error('Failed to create the submission row.');
  }
  return row;
}

export async function markSubmissionAnalyzing(
  userId: string,
  submissionId: string,
  startedAt: Date,
): Promise<boolean> {
  const rows = await db
    .update(submissions)
    .set({
      status: 'analyzing',
      analyzingStartedAt: startedAt,
      failureCode: null,
      updatedAt: startedAt,
    })
    .where(
      and(
        eq(submissions.id, submissionId),
        eq(submissions.userId, userId),
        inArray(submissions.status, ['pending', 'failed']),
      ),
    )
    .returning({ id: submissions.id });

  return rows.length > 0;
}

export async function markSubmissionFailed(
  userId: string,
  submissionId: string,
  failureCode: FailureCode,
): Promise<void> {
  await db
    .update(submissions)
    .set({
      status: 'failed',
      failureCode,
      analyzingStartedAt: null,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(submissions.id, submissionId),
        eq(submissions.userId, userId),
        eq(submissions.status, 'analyzing'),
      ),
    );
}

export async function failStaleSubmissionRow(
  userId: string,
  submissionId: string,
  cutoff: Date,
): Promise<void> {
  await db
    .update(submissions)
    .set({
      status: 'failed',
      failureCode: 'interrupted',
      analyzingStartedAt: null,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(submissions.id, submissionId),
        eq(submissions.userId, userId),
        eq(submissions.status, 'analyzing'),
        lt(submissions.analyzingStartedAt, cutoff),
      ),
    );
}

export async function recoverInterruptedSubmissionRows(): Promise<void> {
  await db
    .update(submissions)
    .set({
      status: 'failed',
      failureCode: 'interrupted',
      analyzingStartedAt: null,
      updatedAt: new Date(),
    })
    .where(eq(submissions.status, 'analyzing'));
}

export async function saveAnalysisResultRow(
  userId: string,
  submissionId: string,
  result: AnalysisResult,
  promptVersion: string,
  model: string,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const now = new Date();
    const updated = await tx
      .update(submissions)
      .set({
        status: 'complete',
        failureCode: null,
        analyzingStartedAt: null,
        updatedAt: now,
      })
      .where(
        and(
          eq(submissions.id, submissionId),
          eq(submissions.userId, userId),
          eq(submissions.status, 'analyzing'),
        ),
      )
      .returning({ id: submissions.id });

    if (updated.length === 0) {
      return false;
    }

    await tx
      .insert(analysisResults)
      .values({
        submissionId,
        promptVersion,
        model,
        overallScore: result.feedback.overallScore,
        result,
      })
      .onConflictDoUpdate({
        target: analysisResults.submissionId,
        set: {
          promptVersion,
          model,
          overallScore: result.feedback.overallScore,
          result,
          updatedAt: now,
        },
      });

    return true;
  });
}

export async function deleteSubmissionRow(userId: string, submissionId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.delete(analysisResults).where(eq(analysisResults.submissionId, submissionId));
    await tx
      .delete(submissions)
      .where(and(eq(submissions.id, submissionId), eq(submissions.userId, userId)));
  });
}
