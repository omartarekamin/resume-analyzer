import type { NextFunction, Request, Response } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { requireAuth } from './auth.js';

const mocks = vi.hoisted(() => {
  process.env.FRONTEND_ORIGIN = 'http://localhost:3000';
  process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/test';
  process.env.NEON_AUTH_BASE_URL = 'https://auth.example.com/neondb/auth';

  return {
    createRemoteJWKSet: vi.fn((url: URL) => {
      void url;
      return 'jwks';
    }),
    jwtVerify: vi.fn(),
  };
});

vi.mock('jose', () => ({
  createRemoteJWKSet: mocks.createRemoteJWKSet,
  jwtVerify: mocks.jwtVerify,
}));

const initialJwksCall = mocks.createRemoteJWKSet.mock.calls[0];

function createRequest(authorization?: string): Request {
  return {
    headers: authorization === undefined ? {} : { authorization },
  } as unknown as Request;
}

function createResponse(): { res: Response; locals: Record<string, unknown> } {
  const locals: Record<string, unknown> = {};
  return { res: { locals } as unknown as Response, locals };
}

function createNext() {
  const spy = vi.fn();
  return { next: spy as unknown as NextFunction, spy };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.jwtVerify.mockResolvedValue({ payload: { sub: 'user-1' } });
});

describe('requireAuth', () => {
  it('configures the remote JWKS under the auth base URL and verifies against the origin', () => {
    expect(initialJwksCall?.[0]).toEqual(
      new URL('https://auth.example.com/neondb/auth/.well-known/jwks.json'),
    );
  });

  it('rejects a request without a bearer token', async () => {
    const { res } = createResponse();
    const { next, spy } = createNext();

    await expect(requireAuth(createRequest(), res, next)).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED',
    });
    expect(spy).not.toHaveBeenCalled();
  });

  it('rejects a malformed authorization header', async () => {
    const { res } = createResponse();
    const { next } = createNext();

    await expect(requireAuth(createRequest('Bearer token extra'), res, next)).rejects.toMatchObject(
      { status: 401, code: 'UNAUTHORIZED' },
    );
  });

  it('rejects a token that fails verification', async () => {
    mocks.jwtVerify.mockRejectedValue(new Error('expired'));
    const { res } = createResponse();
    const { next } = createNext();

    await expect(requireAuth(createRequest('Bearer bad-token'), res, next)).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED',
    });
  });

  it('rejects a token without a subject claim', async () => {
    mocks.jwtVerify.mockResolvedValue({ payload: {} });
    const { res } = createResponse();
    const { next } = createNext();

    await expect(requireAuth(createRequest('Bearer token'), res, next)).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED',
    });
  });

  it('stores the subject claim as the user id and continues', async () => {
    const { res, locals } = createResponse();
    const { next, spy } = createNext();

    await requireAuth(createRequest('bearer valid-token'), res, next);

    expect(mocks.jwtVerify).toHaveBeenCalledWith('valid-token', 'jwks', {
      algorithms: ['EdDSA'],
      issuer: 'https://auth.example.com',
      audience: 'https://auth.example.com',
    });
    expect(locals.userId).toBe('user-1');
    expect(spy).toHaveBeenCalledOnce();
  });
});
