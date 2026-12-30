import { describe, expect, it } from 'vitest';
import { listSubmissionsQuerySchema } from './submissions.js';

describe('listSubmissionsQuerySchema', () => {
  it('applies defaults for an empty query', () => {
    expect(listSubmissionsQuerySchema.parse({})).toEqual({ page: 1, limit: 20 });
  });

  it('trims q and coerces page and limit', () => {
    expect(
      listSubmissionsQuerySchema.parse({ q: '  Northwind  ', page: '2', limit: '50' }),
    ).toEqual({ q: 'Northwind', page: 2, limit: 50 });
  });

  it('rejects invalid page, limit and search values', () => {
    expect(listSubmissionsQuerySchema.safeParse({ page: '0' }).success).toBe(false);
    expect(listSubmissionsQuerySchema.safeParse({ limit: '51' }).success).toBe(false);
    expect(listSubmissionsQuerySchema.safeParse({ q: 'x'.repeat(101) }).success).toBe(false);
  });
});
