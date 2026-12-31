import { z } from 'zod';

const scoreSchema = z.number().int().min(0).max(100);
const shortTextSchema = z.string().trim().min(1).max(80);
const tipTextSchema = z.string().trim().min(1).max(600);
const noteSchema = z.string().trim().min(1).max(300);

export const tipSchema = z.object({
  type: z.enum(['good', 'improve']),
  tip: tipTextSchema,
});

export const scoreGroupSchema = z.object({
  score: scoreSchema,
  tips: z.array(tipSchema).min(1).max(6),
});

export const feedbackSchema = z.object({
  overallScore: scoreSchema,
  ATS: scoreGroupSchema,
  toneAndStyle: scoreGroupSchema,
  content: scoreGroupSchema,
  structure: scoreGroupSchema,
  skills: scoreGroupSchema,
});

export const keywordsSchema = z.object({
  matched: z.array(shortTextSchema).max(30),
  missing: z.array(shortTextSchema).max(30),
});

export const exampleRewriteSchema = z.object({
  original: tipTextSchema,
  improved: tipTextSchema,
  note: noteSchema,
});

export const analysisResultSchema = z.object({
  feedback: feedbackSchema,
  keywords: keywordsSchema,
  exampleRewrites: z.array(exampleRewriteSchema).max(6),
});

export type Tip = z.infer<typeof tipSchema>;
export type ScoreGroup = z.infer<typeof scoreGroupSchema>;
export type Feedback = z.infer<typeof feedbackSchema>;
export type Keywords = z.infer<typeof keywordsSchema>;
export type ExampleRewrite = z.infer<typeof exampleRewriteSchema>;
export type AnalysisResult = z.infer<typeof analysisResultSchema>;
