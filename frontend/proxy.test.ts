import { describe, expect, it, vi } from 'vitest';

const middleware = vi.hoisted(() => vi.fn(() => vi.fn()));

vi.mock('@/lib/auth/server', () => ({
  auth: { middleware },
}));

describe('proxy middleware', () => {
  it('configures auth middleware with public routes and matcher', async () => {
    const proxyModule = await import('./proxy');

    expect(middleware).toHaveBeenCalledWith({
      loginUrl: '/login',
      publicRoutes: ['/', '/login', '/sign-up'],
    });
    expect(proxyModule.config.matcher).toEqual(['/((?!_next/static|_next/image|favicon.ico).*)']);
  });
});
