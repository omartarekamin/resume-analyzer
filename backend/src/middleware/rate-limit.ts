import type { Request, Response } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const HOURLY_LIMIT = 5;
const DAILY_LIMIT = 20;
export const UPLOAD_USER_HOURLY_LIMIT = 10;
export const UPLOAD_IP_HOURLY_LIMIT = 30;

function readUserId(res: Response): string {
  const userId: unknown = res.locals.userId;
  return typeof userId === 'string' && userId.length > 0 ? userId : 'unknown';
}

function keyAnalysisByUser(_req: Request, res: Response): string {
  return `analysis:${readUserId(res)}`;
}

function keyUploadByUser(_req: Request, res: Response): string {
  return `upload:user:${readUserId(res)}`;
}

export function keyUploadByIp(req: Request): string {
  // express-rate-limit's helper groups IPv6 clients by /56 so rotating
  // addresses inside one allocation does not bypass the per-IP limit.
  return `upload:ip:${ipKeyGenerator(req.ip ?? 'unknown')}`;
}

function rateLimitHandler(message: string) {
  return (_req: Request, res: Response): void => {
    res.status(429).json({
      error: {
        code: 'RATE_LIMITED',
        message,
      },
    });
  };
}

export const analyzeHourlyRateLimit = rateLimit({
  windowMs: HOUR_MS,
  limit: HOURLY_LIMIT,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: keyAnalysisByUser,
  handler: rateLimitHandler(`You can run ${HOURLY_LIMIT} analyses per hour. Try again later.`),
});

export const analyzeDailyRateLimit = rateLimit({
  windowMs: DAY_MS,
  limit: DAILY_LIMIT,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: keyAnalysisByUser,
  handler: rateLimitHandler(`You can run ${DAILY_LIMIT} analyses per day. Try again later.`),
});

export const uploadUserRateLimit = rateLimit({
  windowMs: HOUR_MS,
  limit: UPLOAD_USER_HOURLY_LIMIT,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: keyUploadByUser,
  handler: rateLimitHandler(
    `You can upload ${UPLOAD_USER_HOURLY_LIMIT} resumes per hour. Try again later.`,
  ),
});

export const uploadIpRateLimit = rateLimit({
  windowMs: HOUR_MS,
  limit: UPLOAD_IP_HOURLY_LIMIT,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: keyUploadByIp,
  handler: rateLimitHandler(
    `You can upload ${UPLOAD_IP_HOURLY_LIMIT} resumes per hour from this network. Try again later.`,
  ),
});
