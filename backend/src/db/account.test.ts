import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  select: vi.fn(),
  from: vi.fn(),
  where: vi.fn(),
  delete: vi.fn(),
  deleteWhere: vi.fn(),
}));

vi.mock('./client.js', () => ({
  db: { transaction: mocks.transaction },
}));

import { deleteUserRows } from './account.js';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.transaction.mockImplementation(async (callback: (tx: unknown) => Promise<void>) => {
    await callback({
      select: mocks.select,
      delete: mocks.delete,
    });
  });
  mocks.from.mockReturnValue({ where: mocks.where });
  mocks.select.mockReturnValue({ from: mocks.from });
  mocks.delete.mockReturnValue({ where: mocks.deleteWhere });
  mocks.deleteWhere.mockResolvedValue(undefined);
});

describe('deleteUserRows', () => {
  it('deletes result rows and submission rows for the user in one transaction', async () => {
    mocks.where.mockResolvedValue([{ id: 'submission-1' }, { id: 'submission-2' }]);

    await deleteUserRows('user-1');

    expect(mocks.transaction).toHaveBeenCalledOnce();
    expect(mocks.select).toHaveBeenCalledOnce();
    expect(mocks.delete).toHaveBeenCalledTimes(2);
    expect(mocks.deleteWhere).toHaveBeenCalledTimes(2);
  });

  it('skips deletes when the user has no submissions', async () => {
    mocks.where.mockResolvedValue([]);

    await deleteUserRows('user-1');

    expect(mocks.delete).not.toHaveBeenCalled();
  });
});
