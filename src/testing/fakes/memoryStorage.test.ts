import { describe, expect, it } from 'vitest';
import { ENTITIES, INDEXES } from '../../config/keys';
import { IDS, makeGrant, makeLink, makeObligation, makeReportRun } from '../fixtures/records';
import { createMemoryStorage } from './memoryStorage';

describe('memory storage', () => {
  it('round-trips records of every entity and removes them', async () => {
    const store = createMemoryStorage();
    await store.put(ENTITIES.grant, makeGrant());
    await store.put(ENTITIES.obligation, makeObligation());
    await store.put(ENTITIES.link, makeLink());
    await store.put(ENTITIES.reportRun, makeReportRun());
    expect(await store.get(ENTITIES.grant, IDS.grant)).toEqual(makeGrant());
    expect(await store.get(ENTITIES.reportRun, IDS.reportRun)).toEqual(makeReportRun());
    await store.remove(ENTITIES.grant, IDS.grant);
    expect(await store.get(ENTITIES.grant, IDS.grant)).toBeUndefined();
  });

  it('rejects invalid records on put', async () => {
    const store = createMemoryStorage();
    await expect(
      store.put(ENTITIES.grant, makeGrant({ status: 'open' as never })),
    ).rejects.toThrow();
  });

  it('queries by partition, sorted by the range attribute, with a cursor', async () => {
    const store = createMemoryStorage();
    await store.put(ENTITIES.grant, makeGrant({ grantId: IDS.grant, nextReportDue: '2026-09-01' }));
    await store.put(
      ENTITIES.grant,
      makeGrant({ grantId: IDS.grant2, nextReportDue: '2026-03-01' }),
    );
    await store.put(ENTITIES.grant, makeGrant({ grantId: IDS.reportRun, status: 'closed' }));
    const query = { index: INDEXES.grantByStatusDue.name, partition: ['active'] };
    const first = await store.query(ENTITIES.grant, { ...query, limit: 1 });
    expect(first.items.map((g) => g.grantId)).toEqual([IDS.grant2]);
    const second = await store.query(ENTITIES.grant, {
      ...query,
      limit: 1,
      cursor: first.nextCursor ?? '',
    });
    expect(second.items.map((g) => g.grantId)).toEqual([IDS.grant]);
    expect(second.nextCursor).toBeUndefined();
  });

  it('fails on an unknown index', async () => {
    const store = createMemoryStorage();
    await expect(async () =>
      store.query(ENTITIES.grant, { index: 'nope', limit: 1 }),
    ).rejects.toThrow('Unknown index');
  });

  it('keeps meta and a single lock', async () => {
    const store = createMemoryStorage();
    expect(await store.getMeta()).toBeUndefined();
    await store.setMeta({ version: 1, migratedAt: '2026-01-01T00:00:00.000Z' });
    expect((await store.getMeta())?.version).toBe(1);
    expect(await store.acquireLock(60)).toBe(true);
    expect(await store.acquireLock(60)).toBe(false);
    await store.releaseLock();
    expect(store.lockHeld()).toBe(false);
  });
});
