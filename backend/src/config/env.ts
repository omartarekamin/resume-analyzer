import { z } from 'zod';

const optionalString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().min(1).optional(),
);

const optionalUrl = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.url().optional(),
);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    FRONTEND_ORIGIN: z.url(),
    DATABASE_URL: z.string().min(1),
    NEON_AUTH_BASE_URL: z.url(),
    AWS_ACCESS_KEY_ID: optionalString,
    AWS_SECRET_ACCESS_KEY: optionalString,
    AWS_ENDPOINT_URL_S3: optionalUrl,
    AWS_REGION: optionalString,
    S3_BUCKET_NAME: optionalString,
    NEON_API_KEY: optionalString,
    NEON_PROJECT_ID: optionalString,
    NEON_BRANCH_ID: optionalString,
    AI_PROVIDER: z.enum(['deepseek', 'fake']).default('deepseek'),
    DEEPSEEK_API_KEY: optionalString,
  })
  .superRefine((value, context) => {
    if (value.AI_PROVIDER === 'fake' && value.NODE_ENV === 'production') {
      context.addIssue({
        code: 'custom',
        path: ['AI_PROVIDER'],
        message: 'AI_PROVIDER=fake is not allowed in production.',
      });
    }
  });

export const env = envSchema.parse(process.env);
