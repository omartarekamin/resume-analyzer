import { createNeonAuth } from '@neon/auth/next/server';
import { z } from 'zod';

const envSchema = z.object({
  NEON_AUTH_BASE_URL: z.url(),
  NEON_AUTH_COOKIE_SECRET: z.string().min(32),
});

const parsedEnv = envSchema.safeParse({
  NEON_AUTH_BASE_URL: process.env.NEON_AUTH_BASE_URL,
  NEON_AUTH_COOKIE_SECRET: process.env.NEON_AUTH_COOKIE_SECRET,
});

if (!parsedEnv.success) {
  const issues = parsedEnv.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`Invalid auth environment: ${issues}`);
}

export const auth = createNeonAuth({
  baseUrl: parsedEnv.data.NEON_AUTH_BASE_URL,
  cookies: {
    secret: parsedEnv.data.NEON_AUTH_COOKIE_SECRET,
  },
});
