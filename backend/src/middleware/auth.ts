import type { NextFunction, Request, Response } from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { env } from '../config/env.js';
import { AppError } from '../lib/app-error.js';

const AUTH_BASE_URL = env.NEON_AUTH_BASE_URL.replace(/\/+$/, '');
const AUTH_ORIGIN = new URL(AUTH_BASE_URL).origin;
const JWKS = createRemoteJWKSet(new URL(`${AUTH_BASE_URL}/.well-known/jwks.json`));

function readBearerToken(header: string | undefined): string | null {
  if (!header) {
    return null;
  }

  const parts = header.trim().split(/\s+/);
  if (parts.length !== 2) {
    return null;
  }

  const [scheme, token] = parts;
  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    return null;
  }

  return token;
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = readBearerToken(req.headers.authorization);
  if (!token) {
    throw new AppError(401, 'UNAUTHORIZED', 'Log in to continue.');
  }

  try {
    const { payload } = await jwtVerify(token, JWKS, {
      algorithms: ['EdDSA'],
      issuer: AUTH_ORIGIN,
      audience: AUTH_ORIGIN,
    });

    if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
      throw new Error('Missing subject claim.');
    }

    res.locals.userId = payload.sub;
  } catch {
    throw new AppError(
      401,
      'UNAUTHORIZED',
      'Your session is invalid or has expired. Log in again.',
    );
  }

  next();
}
