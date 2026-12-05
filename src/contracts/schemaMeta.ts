import { z } from 'zod';
import { isoTimestampSchema } from './common';

/** Value stored under STORAGE_KEYS.schemaMeta by the migration runner. */
export const schemaMetaSchema = z.object({
  version: z.number().int().min(0),
  migratedAt: isoTimestampSchema,
});

export type SchemaMeta = z.infer<typeof schemaMetaSchema>;
