import { describe, expect, it, vi } from 'vitest';

const handlers = vi.hoisted(() => ({
  GET: vi.fn(),
  POST: vi.fn(),
  PUT: vi.fn(),
  DELETE: vi.fn(),
  PATCH: vi.fn(),
}));

vi.mock('@/lib/auth/server', () => ({
  auth: { handler: () => handlers },
}));

describe('auth proxy route', () => {
  it('exports the auth handler methods', async () => {
    const route = await import('./route');

    expect(route.GET).toBe(handlers.GET);
    expect(route.POST).toBe(handlers.POST);
    expect(route.PUT).toBe(handlers.PUT);
    expect(route.DELETE).toBe(handlers.DELETE);
    expect(route.PATCH).toBe(handlers.PATCH);
  });
});
