import { afterEach, describe, expect, it, vi } from 'vitest';

const createNeonAuth = vi.hoisted(() => vi.fn(() => ({ marker: 'auth' })));

vi.mock('@neon/auth/next/server', () => ({ createNeonAuth }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  createNeonAuth.mockClear();
});

describe('auth server', () => {
  it('rejects invalid auth environment variables', async () => {
    vi.stubEnv('NEON_AUTH_BASE_URL', 'not-a-url');
    vi.stubEnv('NEON_AUTH_COOKIE_SECRET', 'too-short');

    await expect(import('./server')).rejects.toThrow('Invalid auth environment');
    expect(createNeonAuth).not.toHaveBeenCalled();
  });

  it('creates the auth instance from valid environment variables', async () => {
    const secret = 'x'.repeat(32);
    vi.stubEnv('NEON_AUTH_BASE_URL', 'https://auth.example.com');
    vi.stubEnv('NEON_AUTH_COOKIE_SECRET', secret);

    const { auth } = await import('./server');

    expect(auth).toEqual({ marker: 'auth' });
    expect(createNeonAuth).toHaveBeenCalledWith({
      baseUrl: 'https://auth.example.com',
      cookies: { secret },
    });
  });
});
