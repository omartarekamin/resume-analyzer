// Schema changes: edit this file, then run from backend/:
//   npm run db:generate   (drizzle-kit generate)
//   npm run db:migrate    (drizzle-kit migrate)
import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const SUBMISSION_STATUSES = ['pending', 'analyzing', 'complete', 'failed'] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export const FAILURE_CODES = [
  'timeout',
  'invalid_output',
  'provider_error',
  'extraction_failed',
  'interrupted',
] as const;
export type FailureCode = (typeof FAILURE_CODES)[number];

export const submissions = pgTable(
  'submissions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: text('user_id').notNull(),
    companyName: text('company_name').notNull(),
    jobTitle: text('job_title').notNull(),
    jobDescription: text('job_description').notNull(),
    fileKey: text('file_key').notNull(),
    fileName: text('file_name').notNull(),
    fileSize: integer('file_size').notNull(),
    mimeType: text('mime_type').notNull(),
    status: text('status').$type<SubmissionStatus>().notNull().default('pending'),
    analyzingStartedAt: timestamp('analyzing_started_at', { withTimezone: true }),
    failureCode: text('failure_code').$type<FailureCode>(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('submissions_user_created_idx').on(table.userId, table.createdAt.desc(), table.id.desc()),
    index('submissions_user_company_idx').on(table.userId, table.companyName),
    index('submissions_user_job_title_idx').on(table.userId, table.jobTitle),
    uniqueIndex('submissions_file_key_idx').on(table.fileKey),
    check(
      'submissions_status_check',
      sql`${table.status} in ('pending', 'analyzing', 'complete', 'failed')`,
    ),
    check(
      'submissions_failure_code_check',
      sql`${table.failureCode} is null or ${table.failureCode} in ('timeout', 'invalid_output', 'provider_error', 'extraction_failed', 'interrupted')`,
    ),
  ],
);

export const analysisResults = pgTable(
  'analysis_results',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    submissionId: uuid('submission_id')
      .notNull()
      .unique()
      .references(() => submissions.id, { onDelete: 'cascade' }),
    promptVersion: text('prompt_version').notNull(),
    model: text('model').notNull(),
    overallScore: smallint('overall_score').notNull(),
    result: jsonb('result').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      'analysis_results_overall_score_check',
      sql`${table.overallScore} >= 0 and ${table.overallScore} <= 100`,
    ),
  ],
);

export type Submission = typeof submissions.$inferSelect;
export type NewSubmission = typeof submissions.$inferInsert;
export type AnalysisResultRow = typeof analysisResults.$inferSelect;
export type NewAnalysisResultRow = typeof analysisResults.$inferInsert;
