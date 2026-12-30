import { z } from 'zod';

export const listSubmissionsQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type ListSubmissionsQuery = z.infer<typeof listSubmissionsQuerySchema>;

export const submissionIdParamsSchema = z.object({
  id: z.uuid(),
});

export type SubmissionIdParams = z.infer<typeof submissionIdParamsSchema>;
