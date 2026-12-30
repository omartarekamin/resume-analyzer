import type { NextFunction, Request, Response } from 'express';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { AppError } from '../lib/app-error.js';
import { errorHandler, notFoundHandler } from './error.js';

function createResponse() {
  const json = vi.fn();
  const status = vi.fn();
  status.mockReturnValue({ json });
  const res = { status, json } as unknown as Response;
  return { res, status, json };
}

const req = {} as unknown as Request;
const next = vi.fn() as unknown as NextFunction;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('notFoundHandler', () => {
  it('returns a 404 JSON envelope', () => {
    const { res, status, json } = createResponse();

    notFoundHandler(req, res, next);

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith({
      error: { code: 'NOT_FOUND', message: 'The requested resource was not found.' },
    });
  });
});

describe('errorHandler', () => {
  it('maps AppError values to the error envelope', () => {
    const { res, status, json } = createResponse();

    errorHandler(new AppError(409, 'CONFLICT', 'Already exists.'), req, res, next);

    expect(status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith({
      error: { code: 'CONFLICT', message: 'Already exists.' },
    });
  });

  it('maps ZodError values to a validation error', () => {
    const { res, status, json } = createResponse();
    const error = z.object({ page: z.number() }).safeParse({ page: 'one' });
    if (error.success) {
      throw new Error('Expected validation to fail.');
    }

    errorHandler(error.error, req, res, next);

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({
      error: { code: 'VALIDATION_ERROR', message: 'The request is invalid.' },
    });
  });

  it('hides unexpected errors and logs only the error name', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { res, status, json } = createResponse();

    errorHandler(new TypeError('sensitive detail'), req, res, next);

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({
      error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Try again.' },
    });
    expect(log).toHaveBeenCalledWith(
      JSON.stringify({
        level: 'error',
        message: 'unhandled request error',
        errorName: 'TypeError',
      }),
    );
  });

  it('handles thrown non-error values', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { res, status } = createResponse();

    errorHandler('unexpected', req, res, next);

    expect(status).toHaveBeenCalledWith(500);
    expect(log).toHaveBeenCalledWith(
      JSON.stringify({
        level: 'error',
        message: 'unhandled request error',
        errorName: 'UnknownError',
      }),
    );
  });
});
