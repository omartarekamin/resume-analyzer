import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  FRONTEND_ORIGIN: z.url(),
  DATABASE_URL: z.string().min(1),
  NEON_AUTH_BASE_URL: z.url(),
});

export const env = envSchema.parse(process.env);
