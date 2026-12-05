import { describe, expect, it, vi } from 'vitest';
import { SCHEMA_VERSION } from '../../config/constants';
import { createLogger } from '../../observability/logger';
import { createMemoryStorage } from '../../testing/fakes/memoryStorage';
import { MIGRATIONS } from '.';
import { runMigrations, type Migration } from './runner';

const NOW = new Date('2026-02-01T09:00:00.000Z');
const clock = { now: (): Date => NOW };
const logger = createLogger('error', 'test', () => undefined);

const migration = (version: number, up = vi.fn(() => Promise.resolve())): Migration => ({
  version,
  up,
});

function setup(migrations: readonly Migration[]): {
  store: ReturnType<typeof createMemoryStorage>;
  run: () => ReturnType<typeof runMigrations>;
} {
  const store = createMemoryStorage();
  return { store, run: () => runMigrations({ store, clock, logger, migrations }) };
}

describe('runMigrations', () => {
  it('applies pending migrations in order and records the latest version', async () => {
    const order: number[] = [];
    const record = (v: number) => vi.fn(() => Promise.resolve(void order.push(v)));
    const { store, run } = setup([1, 2, 3].map((v) => migration(v, record(v))));
    expect(await run()).toEqual({ applied: [1, 2, 3], locked: false });
    expect(order).toEqual([1, 2, 3]);
    expect(await store.getMeta()).toEqual({ version: 3, migratedAt: NOW.toISOString() });
    expect(store.lockHeld()).toBe(false);
  });

  it('is idempotent: a second run applies nothing', async () => {
    const m = migration(1);
    const { run } = setup([m]);
    await run();
    expect(await run()).toEqual({ applied: [], locked: false });
    expect(m.up).toHaveBeenCalledTimes(1);
  });

  it('applies only versions newer than the stored one', async () => {
    const [m1, m2] = [migration(1), migration(2)] as [Migration, Migration];
    const { store, run } = setup([m1, m2]);
    await store.setMeta({ version: 1, migratedAt: NOW.toISOString() });
    expect((await run()).applied).toEqual([2]);
    expect(m1.up).not.toHaveBeenCalled();
  });

  it('resumes after a failure without repeating completed migrations, and releases the lock', async () => {
    const failing = migration(2, vi.fn().mockRejectedValueOnce(new Error('disk')));
    const m1 = migration(1);
    const { store, run } = setup([m1, failing]);
    await expect(run()).rejects.toMatchObject({ code: 'MIGRATION_FAILED', retryable: true });
    expect((await store.getMeta())?.version).toBe(1);
    expect(store.lockHeld()).toBe(false);
    expect((await run()).applied).toEqual([2]);
    expect(m1.up).toHaveBeenCalledTimes(1);
  });

  it('does nothing while another run holds the lock', async () => {
    const m = migration(1);
    const { store, run } = setup([m]);
    await store.acquireLock(60);
    expect(await run()).toEqual({ applied: [], locked: true });
    expect(m.up).not.toHaveBeenCalled();
    expect(store.lockHeld()).toBe(true);
  });

  it.each([
    ['out of order', [2, 1]],
    ['duplicated', [1, 1]],
    ['starting at 0', [0, 1]],
    ['fractional', [1.5]],
  ])('rejects migrations that are %s before touching storage', async (_name, versions) => {
    const { store, run } = setup(versions.map((v) => migration(v)));
    await expect(run()).rejects.toMatchObject({ code: 'MIGRATION_FAILED' });
    expect(await store.getMeta()).toBeUndefined();
  });
});

describe('registered migrations', () => {
  it('end at the schema version stamped on records', () => {
    expect(MIGRATIONS.at(-1)?.version).toBe(SCHEMA_VERSION);
  });

  it('run cleanly from an empty store', async () => {
    const { store, run } = setup(MIGRATIONS);
    await run();
    expect((await store.getMeta())?.version).toBe(SCHEMA_VERSION);
  });
});
