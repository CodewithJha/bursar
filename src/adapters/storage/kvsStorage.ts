import { kvs } from '@forge/kvs';
import { AppError } from '../../config/errors';
import { ERROR_CODES, STORAGE_KEYS } from '../../config/keys';
import { ERROR_MESSAGES } from '../../config/messages';
import { schemaMetaSchema } from '../../contracts';
import type { Logger } from '../../observability/logger';
import type { EntityName, EntityRecords, StoragePort } from '../../services/ports';
import { REGISTRY } from './registry';

const SECONDS_UNIT = 'SECONDS';

async function guard<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (cause) {
    throw new AppError(ERROR_CODES.storageFailed, ERROR_MESSAGES[ERROR_CODES.storageFailed], {
      retryable: true,
      cause,
    });
  }
}

function invalid(entity: string, key: string, cause: unknown): AppError {
  return new AppError(ERROR_CODES.storageFailed, `Stored ${entity} ${key} is invalid`, { cause });
}

/** Custom Entity Store implementation of StoragePort; every read and write is zod-validated. */
export function createKvsStorage(logger: Logger): StoragePort {
  return {
    async get(entity, id) {
      const raw: unknown = await guard(() => kvs.entity<unknown>(entity).get(id));
      if (raw === undefined) return undefined;
      const parsed = REGISTRY[entity].schema.safeParse(raw);
      if (!parsed.success) throw invalid(entity, id, parsed.error);
      return parsed.data;
    },

    async put(entity, record) {
      const parsed = REGISTRY[entity].schema.safeParse(record);
      if (!parsed.success) {
        throw new AppError(
          ERROR_CODES.validationFailed,
          ERROR_MESSAGES[ERROR_CODES.validationFailed],
          {
            fields: parsed.error.issues.map((issue) => issue.path.join('.')),
            cause: parsed.error,
          },
        );
      }
      await guard(() =>
        kvs.entity<unknown>(entity).set(REGISTRY[entity].idOf(parsed.data), parsed.data),
      );
    },

    async remove(entity: EntityName, id) {
      await guard(() => kvs.entity<unknown>(entity).delete(id));
    },

    async query(entity, { index, partition, limit, cursor }) {
      let builder = kvs
        .entity<unknown>(entity)
        .query()
        .index(index, partition ? { partition: [...partition] } : {})
        .limit(limit);
      if (cursor) builder = builder.cursor(cursor);
      const page = await guard(() => builder.getMany());
      const items: EntityRecords[typeof entity][] = [];
      let skipped = 0;
      for (const { key, value } of page.results) {
        const parsed = REGISTRY[entity].schema.safeParse(value);
        if (parsed.success) items.push(parsed.data);
        else {
          skipped += 1;
          logger.warn('storage.record.invalid', { entity, key });
        }
      }
      return { items, skipped, ...(page.nextCursor ? { nextCursor: page.nextCursor } : {}) };
    },

    async getMeta() {
      const raw: unknown = await guard(() => kvs.get(STORAGE_KEYS.schemaMeta));
      if (raw === undefined) return undefined;
      const parsed = schemaMetaSchema.safeParse(raw);
      if (!parsed.success) throw invalid('meta', STORAGE_KEYS.schemaMeta, parsed.error);
      return parsed.data;
    },

    async setMeta(meta) {
      await guard(() => kvs.set(STORAGE_KEYS.schemaMeta, schemaMetaSchema.parse(meta)));
    },

    // Check-then-set is not atomic; migrations are idempotent, so a lost race only repeats work.
    async acquireLock(ttlSeconds) {
      if ((await guard(() => kvs.get(STORAGE_KEYS.migrationLock))) !== undefined) return false;
      await guard(() =>
        kvs.set(STORAGE_KEYS.migrationLock, true, {
          ttl: { value: ttlSeconds, unit: SECONDS_UNIT },
        }),
      );
      return true;
    },

    async releaseLock() {
      await guard(() => kvs.delete(STORAGE_KEYS.migrationLock));
    },
  };
}
