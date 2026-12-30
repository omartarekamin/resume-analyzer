import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  process.env.FRONTEND_ORIGIN = 'http://localhost:3000';
  process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/test';
  process.env.NEON_AUTH_BASE_URL = 'https://auth.example.com';

  const poolInstance = { query: vi.fn() };
  return {
    poolInstance,
    poolConstructor: vi.fn(function PoolMock() {
      return poolInstance;
    }),
    drizzle: vi.fn((options: unknown) => ({ options })),
  };
});

vi.mock('pg', () => ({ Pool: mocks.poolConstructor }));
vi.mock('drizzle-orm/node-postgres', () => ({ drizzle: mocks.drizzle }));

describe('database client', () => {
  it('creates the pool from DATABASE_URL and wraps it with Drizzle', async () => {
    const { db, pool } = await import('./client.js');

    expect(mocks.poolConstructor).toHaveBeenCalledWith({
      connectionString: 'postgresql://user:pass@localhost:5432/test',
    });
    expect(pool).toBe(mocks.poolInstance);
    expect(mocks.drizzle).toHaveBeenCalledWith(
      expect.objectContaining({ client: mocks.poolInstance }),
    );
    expect(db).toMatchObject({ options: { client: mocks.poolInstance } });
  });
});
