import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  token: vi.fn(),
}));

vi.mock('./client', () => ({
  authClient: { token: mocks.token },
}));

import { getAccessToken } from './token';

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('getAccessToken', () => {
  it('returns a fresh JWT from the auth token endpoint', async () => {
    mocks.token.mockResolvedValue({ data: { token: 'fresh-jwt' }, error: null });

    await expect(getAccessToken()).resolves.toBe('fresh-jwt');
    expect(mocks.token).toHaveBeenCalledOnce();
  });

  it('returns null when the token endpoint reports an error or no token', async () => {
    mocks.token.mockResolvedValueOnce({ data: null, error: { status: 401 } });
    await expect(getAccessToken()).resolves.toBeNull();

    mocks.token.mockResolvedValueOnce({ data: {}, error: null });
    await expect(getAccessToken()).resolves.toBeNull();

    mocks.token.mockRejectedValueOnce(new Error('network failed'));
    await expect(getAccessToken()).resolves.toBeNull();
  });

  it('shares one in-flight token request between concurrent callers', async () => {
    let resolveToken: (value: unknown) => void = () => undefined;
    mocks.token.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveToken = resolve;
        }),
    );

    const first = getAccessToken();
    const second = getAccessToken();
    expect(mocks.token).toHaveBeenCalledOnce();

    resolveToken({ data: { token: 'shared-jwt' }, error: null });
    await expect(Promise.all([first, second])).resolves.toEqual(['shared-jwt', 'shared-jwt']);
  });
});
