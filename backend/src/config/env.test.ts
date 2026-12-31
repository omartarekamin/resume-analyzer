import { afterEach, describe, expect, it, vi } from 'vitest';

const ENV_KEYS = [
  'NODE_ENV',
  'PORT',
  'FRONTEND_ORIGIN',
  'DATABASE_URL',
  'NEON_AUTH_BASE_URL',
  'AI_PROVIDER',
  'DEEPSEEK_API_KEY',
] as const;

const originalEnv = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));

function restoreEnv(): void {
  for (const key of ENV_KEYS) {
    const value = originalEnv[key];
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
}

function setRequiredEnv(): void {
  process.env.FRONTEND_ORIGIN = 'http://localhost:3000';
  process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/test';
  process.env.NEON_AUTH_BASE_URL = 'https://auth.example.com';
}

afterEach(() => {
  restoreEnv();
  vi.resetModules();
});

describe('env', () => {
  it('applies defaults when NODE_ENV and PORT are missing', async () => {
    setRequiredEnv();
    delete process.env.NODE_ENV;
    delete process.env.PORT;

    const { env } = await import('./env.js');

    expect(env).toEqual({
      NODE_ENV: 'development',
      PORT: 4000,
      FRONTEND_ORIGIN: 'http://localhost:3000',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/test',
      NEON_AUTH_BASE_URL: 'https://auth.example.com',
      AI_PROVIDER: 'deepseek',
    });
  });

  it('parses provided environment values', async () => {
    setRequiredEnv();
    process.env.NODE_ENV = 'production';
    process.env.PORT = '5000';
    process.env.DEEPSEEK_API_KEY = 'test-key';

    const { env } = await import('./env.js');

    expect(env.NODE_ENV).toBe('production');
    expect(env.PORT).toBe(5000);
    expect(env.DEEPSEEK_API_KEY).toBe('test-key');
  });

  it('rejects the fake AI provider in production and invalid providers', async () => {
    setRequiredEnv();
    process.env.NODE_ENV = 'production';
    process.env.AI_PROVIDER = 'fake';

    await expect(import('./env.js')).rejects.toThrow();

    vi.resetModules();
    delete process.env.NODE_ENV;
    process.env.AI_PROVIDER = 'unknown';

    await expect(import('./env.js')).rejects.toThrow();
  });

  it('rejects invalid environment values', async () => {
    setRequiredEnv();
    process.env.PORT = 'not-a-port';

    await expect(import('./env.js')).rejects.toThrow();
  });

  it('rejects a missing database URL', async () => {
    setRequiredEnv();
    delete process.env.DATABASE_URL;

    await expect(import('./env.js')).rejects.toThrow();
  });
});
