import { describe, expect, it, vi } from 'vitest';

const createAuthClient = vi.hoisted(() => vi.fn(() => ({ marker: 'client' })));

vi.mock('@neon/auth/next', () => ({ createAuthClient }));

describe('auth client', () => {
  it('creates the browser auth client', async () => {
    const { authClient } = await import('./client');

    expect(createAuthClient).toHaveBeenCalledOnce();
    expect(authClient).toEqual({ marker: 'client' });
  });
});
