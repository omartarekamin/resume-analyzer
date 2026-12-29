import { afterEach, describe, expect, it, vi } from 'vitest';
import { logInfo } from './logger.js';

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
