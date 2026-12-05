import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { z } from 'zod';
import { ENTITIES, INDEXES } from '../config/keys';
import { grantSchema, linkSchema, obligationSchema, reportRunSchema } from '../contracts';

const manifestSchema = z.object({
  permissions: z.object({ scopes: z.array(z.string()) }),
  modules: z.object({ function: z.array(z.object({ key: z.string(), handler: z.string() })) }),
  app: z.object({
    storage: z.object({
      entities: z.array(
        z.object({
          name: z.string(),
          attributes: z.record(z.string(), z.object({ type: z.string() })),
          indexes: z.array(
            z.object({
              name: z.string(),
              partition: z.array(z.string()),
              range: z.array(z.string()),
            }),
          ),
        }),
      ),
    }),
  }),
});

const manifest = manifestSchema.parse(
  parse(readFileSync(join(import.meta.dirname, '../../manifest.yml'), 'utf8')),
);
const entities = new Map(manifest.app.storage.entities.map((entity) => [entity.name, entity]));

const schemas = {
  [ENTITIES.grant]: grantSchema,
  [ENTITIES.obligation]: obligationSchema,
  [ENTITIES.link]: linkSchema,
  [ENTITIES.reportRun]: reportRunSchema,
};

describe('manifest.yml agrees with src/config/keys.ts', () => {
  it('declares exactly the entities named in ENTITIES', () => {
    expect([...entities.keys()].sort()).toEqual(Object.values(ENTITIES).sort());
  });

  it.each(Object.entries(schemas))(
    'declares every stored field of %s as an attribute',
    (name, schema) => {
      expect(Object.keys(entities.get(name)?.attributes ?? {}).sort()).toEqual(
        Object.keys(schema.shape).sort(),
      );
    },
  );

  it('declares exactly the indexes in INDEXES, on declared attributes', () => {
    const declared = manifest.app.storage.entities.flatMap((entity) =>
      entity.indexes.map((index) => ({ entity: entity.name, ...index })),
    );
    expect(declared.map((index) => JSON.stringify(index)).sort()).toEqual(
      Object.values(INDEXES)
        .map((index) =>
          JSON.stringify({
            entity: index.entity,
            name: index.name,
            partition: index.partition,
            range: index.range,
          }),
        )
        .sort(),
    );
    for (const index of declared) {
      const attributes = entities.get(index.entity)?.attributes ?? {};
      for (const attribute of [...index.partition, ...index.range])
        expect(attributes).toHaveProperty(attribute);
    }
  });

  it('requests only the scopes the adapters need, and no external egress', () => {
    expect([...manifest.permissions.scopes].sort()).toEqual([
      'read:jira-work',
      'read:page:confluence',
      'storage:app',
    ]);
    expect(manifest.permissions).not.toHaveProperty('external');
  });

  it('points every function handler at an export of src/index.ts', async () => {
    const exports: Record<string, unknown> = await import('../index');
    for (const { handler } of manifest.modules.function) {
      const [file, name = ''] = handler.split('.');
      expect(file).toBe('index');
      expect(typeof exports[name]).toBe('function');
    }
  });
});
