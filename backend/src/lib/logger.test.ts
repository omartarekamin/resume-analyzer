import { afterEach, describe, expect, it, vi } from 'vitest';
import { logError, logInfo } from './logger.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('logInfo', () => {
  it('writes a JSON log line with the message and fields', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);

    logInfo('backend listening', { port: 4000 });

    expect(log).toHaveBeenCalledWith(
      JSON.stringify({ level: 'info', message: 'backend listening', port: 4000 }),
    );
  });

  it('writes a JSON log line without extra fields', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);

    logInfo('ready');

    expect(log).toHaveBeenCalledWith(JSON.stringify({ level: 'info', message: 'ready' }));
  });
});

describe('logError', () => {
  it('writes an error JSON log line with fields', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    logError('unhandled request error', { errorName: 'Error' });

    expect(log).toHaveBeenCalledWith(
      JSON.stringify({
        level: 'error',
        message: 'unhandled request error',
        errorName: 'Error',
      }),
    );
  });
});
