import { REGISTRY } from '../../adapters/storage/registry';
import { AppError } from '../../config/errors';
import { ERROR_CODES, INDEXES } from '../../config/keys';
import type { SchemaMeta } from '../../contracts';
import type { EntityName, StoragePort } from '../../services/ports';

type Row = Record<string, unknown>;

/** Runs sync work so a throw becomes a rejection, like the real async adapter. */
const settle = <T>(work: () => T): Promise<T> =>
  new Promise((resolve) => {
    resolve(work());
  });

/** In-memory StoragePort that validates like the real adapter and honours the declared indexes. */
export function createMemoryStorage(): StoragePort & { lockHeld: () => boolean } {
  const tables = new Map<EntityName, Map<string, unknown>>();
  let meta: SchemaMeta | undefined;
  let locked = false;
  const table = (entity: EntityName): Map<string, unknown> => {
    const existing = tables.get(entity);
    if (existing) return existing;
    const created = new Map<string, unknown>();
    tables.set(entity, created);
    return created;
  };

  return {
    lockHeld: () => locked,

    get(entity, id) {
      return settle(() => {
        const raw = table(entity).get(id);
        return raw === undefined ? undefined : REGISTRY[entity].schema.parse(raw);
      });
    },

    put(entity, record) {
      return settle(() => {
        const parsed = REGISTRY[entity].schema.parse(record);
        table(entity).set(REGISTRY[entity].idOf(parsed), structuredClone(parsed));
      });
    },

    remove(entity, id) {
      table(entity).delete(id);
      return Promise.resolve();
    },

    query(entity, { index, partition = [], limit, cursor }) {
      return settle(() => {
        const definition = Object.values(INDEXES).find(
          (d) => d.entity === entity && d.name === index,
        );
        if (!definition)
          throw new AppError(ERROR_CODES.internal, `Unknown index ${entity}/${index}`);
        const rows = [...table(entity).values()] as Row[];
        const matching = rows
          .filter((row) => definition.partition.every((attr, i) => row[attr] === partition[i]))
          .sort((a, b) =>
            definition.range
              .map((attr) => String(a[attr]))
              .join('\0')
              .localeCompare(definition.range.map((attr) => String(b[attr])).join('\0')),
          );
        const start = cursor ? Number(cursor) : 0;
        const slice = matching.slice(start, start + limit);
        const next = start + limit;
        return {
          items: slice.map((row) => REGISTRY[entity].schema.parse(row)),
          skipped: 0,
          ...(next < matching.length ? { nextCursor: String(next) } : {}),
        };
      });
    },

    getMeta: () => Promise.resolve(meta),
    setMeta(value) {
      meta = value;
      return Promise.resolve();
    },
    acquireLock() {
      if (locked) return Promise.resolve(false);
      locked = true;
      return Promise.resolve(true);
    },
    releaseLock() {
      locked = false;
      return Promise.resolve();
    },
  };
}
