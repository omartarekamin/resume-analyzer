import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const state: { multerOptions?: unknown } = {};
  return {
    single: vi.fn(),
    handler: vi.fn(),
    memoryStorage: vi.fn(() => ({ kind: 'memory' })),
    state,
  };
});

vi.mock('multer', () => {
  class MulterError extends Error {
    readonly code: string;
    constructor(code: string) {
      super(code);
      this.code = code;
    }
  }
  const multer = Object.assign(
    vi.fn((options: unknown) => {
      mocks.state.multerOptions = options;
      mocks.single.mockReturnValue(mocks.handler);
      return { single: mocks.single };
    }),
    { memoryStorage: mocks.memoryStorage, MulterError },
  );
  return { default: multer };
});

import multer from 'multer';
import { uploadResume } from './upload.js';

const req = {} as unknown as Request;
const res = {} as unknown as Response;

function runUpload(error: unknown): unknown[][] {
  mocks.handler.mockImplementation(
    (_req: Request, _res: Response, callback: (uploadError: unknown) => void) => {
      callback(error);
    },
  );
  const calls: unknown[][] = [];
  const next = ((...args: unknown[]) => {
    calls.push(args);
  }) as NextFunction;
  uploadResume(req, res, next);
  return calls;
}

describe('uploadResume middleware', () => {
  it('configures memory storage with the 20 MB single-file limit', () => {
    runUpload(null);

    expect(mocks.single).toHaveBeenCalledWith('resume');
    expect(mocks.state.multerOptions).toEqual({
      storage: { kind: 'memory' },
      limits: { fileSize: 20 * 1024 * 1024, files: 1 },
    });
  });

  it('passes successful uploads through', () => {
    const calls = runUpload(null);

    expect(calls).toEqual([[]]);
  });

  it('maps the size limit to FILE_TOO_LARGE and other errors to VALIDATION_ERROR', () => {
    const tooLarge = new multer.MulterError('LIMIT_FILE_SIZE');
    expect(runUpload(tooLarge)).toEqual([
      [expect.objectContaining({ status: 413, code: 'FILE_TOO_LARGE' })],
    ]);

    const otherLimit = new multer.MulterError('LIMIT_UNEXPECTED_FILE');
    expect(runUpload(otherLimit)).toEqual([
      [expect.objectContaining({ status: 400, code: 'VALIDATION_ERROR' })],
    ]);

    expect(runUpload(new Error('bad boundary'))).toEqual([
      [expect.objectContaining({ status: 400, code: 'VALIDATION_ERROR' })],
    ]);
  });
});
