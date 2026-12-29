import { afterEach, describe, expect, it, vi } from 'vitest';

const originalNodeEnv = process.env.NODE_ENV;
const originalPort = process.env.PORT;

function restoreEnv(): void {
  if (originalNodeEnv === undefined) {
    delete process.env.NODE_ENV;
  } else {
    process.env.NODE_ENV = originalNodeEnv;
  }

  if (originalPort === undefined) {
    delete process.env.PORT;
  } else {
    process.env.PORT = originalPort;
  }
}

afterEach(() => {
  restoreEnv();
  vi.resetModules();
});

describe('env', () => {
  it('applies defaults when NODE_ENV and PORT are missing', async () => {
    delete process.env.NODE_ENV;
    delete process.env.PORT;

    const { env } = await import('./env.js');

    expect(env).toEqual({ NODE_ENV: 'development', PORT: 4000 });
  });

  it('parses provided environment values', async () => {
    process.env.NODE_ENV = 'production';
    process.env.PORT = '5000';

    const { env } = await import('./env.js');

    expect(env).toEqual({ NODE_ENV: 'production', PORT: 5000 });
  });

  it('rejects invalid environment values', async () => {
    process.env.PORT = 'not-a-port';

    await expect(import('./env.js')).rejects.toThrow();
  });
});
