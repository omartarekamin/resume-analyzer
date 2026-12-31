import { z } from 'zod';

export const submissionStatusSchema = z.enum(['pending', 'analyzing', 'complete', 'failed']);
export type SubmissionStatus = z.infer<typeof submissionStatusSchema>;

export const submissionListItemSchema = z.object({
  id: z.string().min(1),
  companyName: z.string(),
  jobTitle: z.string(),
  fileName: z.string(),
  fileSize: z.number().int().nonnegative(),
  mimeType: z.string(),
  status: submissionStatusSchema,
  overallScore: z.number().int().min(0).max(100).nullable(),
  atsScore: z.number().int().min(0).max(100).nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type SubmissionListItem = z.infer<typeof submissionListItemSchema>;

export const paginationSchema = z.object({
  page: z.number().int().min(1),
  limit: z.number().int().min(1).max(50),
  total: z.number().int().min(0),
  totalPages: z.number().int().min(0),
});
export type Pagination = z.infer<typeof paginationSchema>;

export const submissionsListResponseSchema = z.object({
  data: z.object({
    items: z.array(submissionListItemSchema),
    pagination: paginationSchema,
  }),
});
export type SubmissionsListResponse = z.infer<typeof submissionsListResponseSchema>;

export const deleteAccountResponseSchema = z.object({
  data: z.object({
    deleted: z.literal(true),
  }),
});
export type DeleteAccountResponse = z.infer<typeof deleteAccountResponseSchema>;

const scoreSchema = z.number().int().min(0).max(100);
const shortTextSchema = z.string().trim().min(1).max(80);
const tipTextSchema = z.string().trim().min(1).max(600);
const noteSchema = z.string().trim().min(1).max(300);

export const tipSchema = z.object({
  type: z.enum(['good', 'improve']),
  tip: tipTextSchema,
});
export type Tip = z.infer<typeof tipSchema>;

export const scoreGroupSchema = z.object({
  score: scoreSchema,
  tips: z.array(tipSchema).min(1).max(6),
});
export type ScoreGroup = z.infer<typeof scoreGroupSchema>;

export const feedbackSchema = z.object({
  overallScore: scoreSchema,
  ATS: scoreGroupSchema,
  toneAndStyle: scoreGroupSchema,
  content: scoreGroupSchema,
  structure: scoreGroupSchema,
  skills: scoreGroupSchema,
});
export type Feedback = z.infer<typeof feedbackSchema>;

export const keywordsSchema = z.object({
  matched: z.array(shortTextSchema).max(30),
  missing: z.array(shortTextSchema).max(30),
});
export type Keywords = z.infer<typeof keywordsSchema>;

export const exampleRewriteSchema = z.object({
  original: tipTextSchema,
  improved: tipTextSchema,
  note: noteSchema,
});
export type ExampleRewrite = z.infer<typeof exampleRewriteSchema>;

export const analysisResultSchema = z.object({
  feedback: feedbackSchema,
  keywords: keywordsSchema,
  exampleRewrites: z.array(exampleRewriteSchema).max(6),
});
export type AnalysisResult = z.infer<typeof analysisResultSchema>;

export const failureCodeSchema = z.enum([
  'timeout',
  'invalid_output',
  'provider_error',
  'extraction_failed',
  'interrupted',
]);
export type FailureCode = z.infer<typeof failureCodeSchema>;

export const submissionDetailSchema = z.object({
  id: z.string().min(1),
  companyName: z.string(),
  jobTitle: z.string(),
  jobDescription: z.string(),
  fileName: z.string(),
  fileSize: z.number().int().nonnegative(),
  mimeType: z.string(),
  status: submissionStatusSchema,
  failureCode: failureCodeSchema.nullable(),
  analyzingStartedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  feedback: feedbackSchema.nullable(),
  keywords: keywordsSchema.nullable(),
  exampleRewrites: z.array(exampleRewriteSchema).nullable(),
});
export type SubmissionDetail = z.infer<typeof submissionDetailSchema>;

export const submissionDetailResponseSchema = z.object({
  data: submissionDetailSchema,
});
export type SubmissionDetailResponse = z.infer<typeof submissionDetailResponseSchema>;

export const deleteSubmissionResponseSchema = z.object({
  data: z.object({
    id: z.string().min(1),
  }),
});
export type DeleteSubmissionResponse = z.infer<typeof deleteSubmissionResponseSchema>;
