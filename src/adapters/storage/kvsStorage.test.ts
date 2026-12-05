import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ENTITIES, STORAGE_KEYS } from '../../config/keys';
import { createLogger } from '../../observability/logger';
import { IDS, makeGrant } from '../../testing/fixtures/records';
import { createKvsStorage } from './kvsStorage';

const mocks = vi.hoisted(() => {
  const entityStore = new Map<string, unknown>();
  const queryCalls: unknown[] = [];
  let queryResult: { results: { key: string; value: unknown }[]; nextCursor?: string } = {
    results: [],
  };
  const builder = {
    index: vi.fn((...args: unknown[]) => (queryCalls.push(args), builder)),
    limit: vi.fn((...args: unknown[]) => (queryCalls.push(args), builder)),
    cursor: vi.fn((...args: unknown[]) => (queryCalls.push(args), builder)),
    getMany: vi.fn(() => Promise.resolve(queryResult)),
  };
  const plain = new Map<string, unknown>();
  const kvs = {
    entity: vi.fn(() => ({
      get: vi.fn((key: string) => Promise.resolve(entityStore.get(key))),
      set: vi.fn((key: string, value: unknown) =>
        Promise.resolve(void entityStore.set(key, value)),
      ),
      delete: vi.fn((key: string) => Promise.resolve(void entityStore.delete(key))),
      query: vi.fn(() => builder),
    })),
    get: vi.fn((key: string) => Promise.resolve(plain.get(key))),
    set: vi.fn((key: string, value: unknown) => Promise.resolve(void plain.set(key, value))),
    delete: vi.fn((key: string) => Promise.resolve(void plain.delete(key))),
  };
  return {
    kvs,
    entityStore,
    plain,
    queryCalls,
    setQueryResult: (value: typeof queryResult): void => void (queryResult = value),
  };
});

vi.mock('@forge/kvs', () => ({ kvs: mocks.kvs }));

const warnings: unknown[] = [];
const storage = createKvsStorage(
  createLogger('debug', 'test', (line) => warnings.push(JSON.parse(line))),
);

beforeEach(() => {
  mocks.entityStore.clear();
  mocks.plain.clear();
  mocks.queryCalls.length = 0;
  warnings.length = 0;
  vi.clearAllMocks();
});

describe('kvs storage adapter', () => {
  it('writes validated records under their id and reads them back', async () => {
    await storage.put(ENTITIES.grant, makeGrant());
    expect(mocks.entityStore.get(IDS.grant)).toEqual(makeGrant());
    expect(await storage.get(ENTITIES.grant, IDS.grant)).toEqual(makeGrant());
    expect(await storage.get(ENTITIES.grant, IDS.grant2)).toBeUndefined();
  });

  it('rejects an invalid record before writing, naming the field path', async () => {
    const bad = makeGrant({ status: 'open' as never });
    await expect(storage.put(ENTITIES.grant, bad)).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
      fields: ['status'],
    });
    expect(mocks.entityStore.size).toBe(0);
  });

  it('throws STORAGE_FAILED when a single stored record is invalid', async () => {
    mocks.entityStore.set(IDS.grant, { nope: true });
    await expect(storage.get(ENTITIES.grant, IDS.grant)).rejects.toMatchObject({
      code: 'STORAGE_FAILED',
    });
  });

  it('wraps platform errors as retryable STORAGE_FAILED', async () => {
    mocks.kvs.entity.mockImplementationOnce(() => {
      throw new Error('boom');
    });
    await expect(storage.remove(ENTITIES.grant, IDS.grant)).rejects.toMatchObject({
      code: 'STORAGE_FAILED',
      retryable: true,
    });
  });

  it('removes records', async () => {
    mocks.entityStore.set(IDS.grant, makeGrant());
    await storage.remove(ENTITIES.grant, IDS.grant);
    expect(mocks.entityStore.size).toBe(0);
  });

  it('queries an index with partition, limit and cursor, skipping invalid rows', async () => {
    mocks.setQueryResult({
      results: [
        { key: IDS.grant, value: makeGrant() },
        { key: IDS.grant2, value: { broken: 1 } },
      ],
      nextCursor: 'next',
    });
    const page = await storage.query(ENTITIES.grant, {
      index: 'by-status-due',
      partition: ['active'],
      limit: 10,
      cursor: 'c1',
    });
    expect(page).toEqual({ items: [makeGrant()], skipped: 1, nextCursor: 'next' });
    expect(mocks.queryCalls).toEqual([['by-status-due', { partition: ['active'] }], [10], ['c1']]);
    expect(warnings).toEqual([
      expect.objectContaining({
        event: 'storage.record.invalid',
        entity: 'grant',
        key: IDS.grant2,
      }),
    ]);
  });

  it('queries without partition or cursor and omits nextCursor when finished', async () => {
    mocks.setQueryResult({ results: [] });
    const page = await storage.query(ENTITIES.grant, { index: 'by-status-due', limit: 5 });
    expect(page).toEqual({ items: [], skipped: 0 });
    expect(mocks.queryCalls).toEqual([['by-status-due', {}], [5]]);
  });

  it('stores and validates schema meta', async () => {
    expect(await storage.getMeta()).toBeUndefined();
    const meta = { version: 1, migratedAt: '2026-01-01T00:00:00.000Z' };
    await storage.setMeta(meta);
    expect(await storage.getMeta()).toEqual(meta);
    mocks.plain.set(STORAGE_KEYS.schemaMeta, { version: 'x' });
    await expect(storage.getMeta()).rejects.toMatchObject({ code: 'STORAGE_FAILED' });
  });

  it('acquires the lock once with a TTL and releases it', async () => {
    expect(await storage.acquireLock(30)).toBe(true);
    expect(mocks.kvs.set).toHaveBeenCalledWith(STORAGE_KEYS.migrationLock, true, {
      ttl: { value: 30, unit: 'SECONDS' },
    });
    expect(await storage.acquireLock(30)).toBe(false);
    await storage.releaseLock();
    expect(await storage.acquireLock(30)).toBe(true);
  });
});
