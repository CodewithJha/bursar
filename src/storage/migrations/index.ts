import { v1 } from './v1';
import type { Migration } from './runner';

/** Ordered, append-only. Add vN.ts, append it here and bump SCHEMA_VERSION. */
export const MIGRATIONS: readonly Migration[] = [v1];

export { runMigrations } from './runner';
export type { Migration, MigrationResult } from './runner';
