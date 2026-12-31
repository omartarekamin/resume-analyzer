import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  listen: vi.fn((port: number, callback: () => void) => {
    callback();
    return { port };
  }),
  logInfo: vi.fn(),
  recoverInterruptedAnalyses: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('./app.js', () => ({ app: { listen: mocks.listen } }));
vi.mock('./lib/logger.js', () => ({ logInfo: mocks.logInfo }));
vi.mock('./services/submissions.js', () => ({
  recoverInterruptedAnalyses: mocks.recoverInterruptedAnalyses,
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.resetModules();
  vi.stubEnv('FRONTEND_ORIGIN', 'http://localhost:3000');
  vi.stubEnv('DATABASE_URL', 'postgresql://user:pass@localhost:5432/test');
  vi.stubEnv('NEON_AUTH_BASE_URL', 'https://auth.example.com');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('backend entrypoint', () => {
  it('starts listening and logs the port', async () => {
    await import('./index.js');
    const { env } = await import('./config/env.js');

    expect(mocks.recoverInterruptedAnalyses).toHaveBeenCalledOnce();
    expect(mocks.listen).toHaveBeenCalledWith(env.PORT, expect.any(Function));
    expect(mocks.logInfo).toHaveBeenCalledWith('backend listening', { port: env.PORT });
  });
});
