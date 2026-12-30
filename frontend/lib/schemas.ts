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
