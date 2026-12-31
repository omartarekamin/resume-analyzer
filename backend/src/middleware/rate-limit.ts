import type { Request, Response } from 'express';
import { rateLimit } from 'express-rate-limit';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const HOURLY_LIMIT = 5;
const DAILY_LIMIT = 20;

function keyByUser(_req: Request, res: Response): string {
  const userId: unknown = res.locals.userId;
  return `analysis:${typeof userId === 'string' && userId.length > 0 ? userId : 'unknown'}`;
}

function rateLimitHandler(limit: number, windowLabel: string) {
  return (_req: Request, res: Response): void => {
    res.status(429).json({
      error: {
        code: 'RATE_LIMITED',
        message: `You can run ${limit} analyses per ${windowLabel}. Try again later.`,
      },
    });
  };
}

export const analyzeHourlyRateLimit = rateLimit({
  windowMs: HOUR_MS,
  limit: HOURLY_LIMIT,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: keyByUser,
  handler: rateLimitHandler(HOURLY_LIMIT, 'hour'),
});

export const analyzeDailyRateLimit = rateLimit({
  windowMs: DAY_MS,
  limit: DAILY_LIMIT,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: keyByUser,
  handler: rateLimitHandler(DAILY_LIMIT, 'day'),
});
