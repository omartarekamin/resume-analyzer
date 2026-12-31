import type { NextFunction, Request, Response } from 'express';

export interface ConcurrencyGateOptions {
  maxConcurrent: number;
  message: string;
}

export function createConcurrencyGate({ maxConcurrent, message }: ConcurrencyGateOptions) {
  let inFlight = 0;

  return function concurrencyGate(_req: Request, res: Response, next: NextFunction): void {
    if (inFlight >= maxConcurrent) {
      res.setHeader('Retry-After', '10');
      res.status(503).json({
        error: {
          code: 'SERVER_BUSY',
          message,
        },
      });
      return;
    }

    inFlight += 1;
    let released = false;

    function release(): void {
      if (released) {
        return;
      }
      released = true;
      inFlight -= 1;
    }

    res.once('finish', release);
    res.once('close', release);
    next();
  };
}

// These gates are process-wide for the single-instance v1 backend. Before
// scaling out, replace them with a shared queue or worker pool.
export const MAX_CONCURRENT_ANALYSES = 2;
export const MAX_CONCURRENT_UPLOADS = 2;

export const analysisConcurrencyGate = createConcurrencyGate({
  maxConcurrent: MAX_CONCURRENT_ANALYSES,
  message: 'The analysis service is busy. Try again in a moment.',
});

export const uploadConcurrencyGate = createConcurrencyGate({
  maxConcurrent: MAX_CONCURRENT_UPLOADS,
  message: 'The upload service is busy. Try again in a moment.',
});
