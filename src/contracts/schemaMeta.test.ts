import { describe, expect, it } from 'vitest';
import { schemaMetaSchema } from './schemaMeta';

describe('schemaMetaSchema', () => {
  it('accepts version 0 (nothing migrated) and later', () => {
    expect(
      schemaMetaSchema.safeParse({ version: 0, migratedAt: '2026-01-01T00:00:00.000Z' }).success,
    ).toBe(true);
  });

  it.each([{ version: -1 }, { version: 1.5 }, { version: 1, migratedAt: 'yesterday' }])(
    'rejects %o',
    (patch) => {
      const base = { version: 1, migratedAt: '2026-01-01T00:00:00.000Z' };
      expect(schemaMetaSchema.safeParse({ ...base, ...patch }).success).toBe(false);
    },
  );
});
