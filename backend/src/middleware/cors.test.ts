import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { cors } from './cors.js';

vi.hoisted(() => {
  process.env.FRONTEND_ORIGIN = 'http://localhost:3000';
  process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/test';
  process.env.NEON_AUTH_BASE_URL = 'https://auth.example.com';
});

function createResponse() {
  const setHeader = vi.fn();
  const status = vi.fn();
  const end = vi.fn();
  status.mockReturnValue({ end });
  const res = { setHeader, status, end } as unknown as Response;
  return { res, setHeader, status, end };
}

function createNext() {
  const spy = vi.fn();
  return { next: spy as unknown as NextFunction, spy };
}

describe('cors', () => {
  it('sets CORS headers and continues for normal requests', () => {
    const { res, setHeader } = createResponse();
    const { next, spy } = createNext();
    const req = { method: 'GET' } as unknown as Request;

    cors(req, res, next);

    expect(setHeader).toHaveBeenCalledWith('Access-Control-Allow-Origin', 'http://localhost:3000');
    expect(setHeader).toHaveBeenCalledWith('Vary', 'Origin');
    expect(setHeader).toHaveBeenCalledWith(
      'Access-Control-Allow-Headers',
      'Authorization, Content-Type',
    );
    expect(setHeader).toHaveBeenCalledWith(
      'Access-Control-Allow-Methods',
      'GET, POST, DELETE, OPTIONS',
    );
    expect(spy).toHaveBeenCalledOnce();
  });

  it('ends preflight requests with 204', () => {
    const { res, status, end } = createResponse();
    const { next, spy } = createNext();
    const req = { method: 'OPTIONS' } as unknown as Request;

    cors(req, res, next);

    expect(status).toHaveBeenCalledWith(204);
    expect(end).toHaveBeenCalledOnce();
    expect(spy).not.toHaveBeenCalled();
  });
});
