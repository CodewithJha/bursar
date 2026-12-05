import { MIGRATION_LOCK_TTL_SECONDS } from '../../config/constants';
import { AppError } from '../../config/errors';
import { ERROR_CODES } from '../../config/keys';
import { ERROR_MESSAGES } from '../../config/messages';
import type { Logger } from '../../observability/logger';
import type { ClockPort, StoragePort } from '../../services/ports';

export type Migration = { version: number; up: (store: StoragePort) => Promise<void> };
export type MigrationResult = { applied: number[]; locked: boolean };

type Deps = {
  store: StoragePort;
  clock: ClockPort;
  logger: Logger;
  migrations: readonly Migration[];
};

function assertOrdered(migrations: readonly Migration[]): void {
  const ordered = migrations.every(
    (migration, index) =>
      Number.isInteger(migration.version) &&
      migration.version > (migrations[index - 1]?.version ?? 0),
  );
  if (!ordered) {
    throw new AppError(
      ERROR_CODES.migrationFailed,
      'Migrations must have strictly increasing versions from 1',
    );
  }
}

/**
 * Applies pending migrations in order and records each version after it succeeds, so a failed run
 * resumes where it stopped. Safe to call repeatedly and concurrently (a held lock returns locked).
 */
export async function runMigrations({
  store,
  clock,
  logger,
  migrations,
}: Deps): Promise<MigrationResult> {
  assertOrdered(migrations);
  if (!(await store.acquireLock(MIGRATION_LOCK_TTL_SECONDS))) return { applied: [], locked: true };
  const applied: number[] = [];
  try {
    const current = (await store.getMeta())?.version ?? 0;
    for (const migration of migrations.filter(({ version }) => version > current)) {
      await migration.up(store);
      await store.setMeta({ version: migration.version, migratedAt: clock.now().toISOString() });
      applied.push(migration.version);
      logger.info('migration.applied', { version: migration.version });
    }
    return { applied, locked: false };
  } catch (cause) {
    logger.error('migration.failed', { applied });
    throw new AppError(ERROR_CODES.migrationFailed, ERROR_MESSAGES[ERROR_CODES.migrationFailed], {
      retryable: true,
      cause,
    });
  } finally {
    await store.releaseLock();
  }
}
