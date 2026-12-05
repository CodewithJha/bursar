import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { z } from 'zod';
import { AGENT } from '../../frontend/src/lib/constants';
import { ACTIONS, ENTITIES, INDEXES } from '../config/keys';
import { grantSchema, linkSchema, obligationSchema, reportRunSchema } from '../contracts';

const manifestSchema = z.object({
  resources: z.array(z.object({ key: z.string(), path: z.string() })),
  permissions: z.object({ scopes: z.array(z.string()) }),
  modules: z.object({
    function: z.array(z.object({ key: z.string(), handler: z.string() })),
    'rovo:agent': z.array(
      z.object({
        key: z.string(),
        name: z.string().max(30),
        prompt: z.string(),
        conversationStarters: z.array(z.string()).min(1),
        actions: z.array(z.string()),
      }),
    ),
    'rovo:mcp': z.array(
      z.object({ key: z.string(), name: z.string().max(30), tools: z.array(z.string()) }),
    ),
    action: z.array(
      z.object({
        key: z.string(),
        function: z.string(),
        actionVerb: z.string(),
        inputs: z.record(z.string(), z.object({ type: z.string(), required: z.boolean() })),
      }),
    ),
  }),
  app: z.object({
    rovo: z.object({
      tag: z.string().max(8),
      description: z.string().max(100),
      keywords: z.array(z.string()),
    }),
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
  it('declares app.rovo metadata within the platform limits', () => {
    const { keywords } = manifest.app.rovo;
    expect(keywords.join('').length).toBeLessThanOrEqual(50);
  });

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
      'read:graph:issue:jira',
      'read:graph:page:confluence',
      'read:graph:user:atlassian',
      'read:jira-work',
      'read:page:confluence',
      'storage:app',
      'write:page:confluence',
    ]);
    expect(manifest.permissions).not.toHaveProperty('external');
  });

  it('declares exactly the actions in ACTIONS, each backed by a function of the same name', () => {
    const { action, function: functions } = manifest.modules;
    expect(action.map((item) => item.key).sort()).toEqual(Object.values(ACTIONS).sort());
    for (const [name, key] of Object.entries(ACTIONS)) {
      const declared = action.find((item) => item.key === key);
      expect(declared?.function).toBe(name);
      expect(functions.some((fn) => fn.key === name && fn.handler === `index.${name}`)).toBe(true);
    }
  });

  it('declares the Bursar Advisor with every action and a prompt file that exists', () => {
    const agents = manifest.modules['rovo:agent'];
    expect(agents).toHaveLength(1);
    const [agent] = agents;
    // The UI opens the agent by this key and name, so they must not drift from the manifest.
    expect({ key: agent?.key, name: agent?.name }).toEqual(AGENT);
    expect([...(agent?.actions ?? [])].sort()).toEqual(Object.values(ACTIONS).sort());
    const [resourceKey = '', file = ''] = (agent?.prompt ?? '').replace('resource:', '').split(';');
    const resource = manifest.resources.find((item) => item.key === resourceKey);
    expect(existsSync(join(import.meta.dirname, '../..', resource?.path ?? '', file))).toBe(true);
  });

  it('marks only save-grant-draft and publish-report as writes', () => {
    const verbs = Object.fromEntries(manifest.modules.action.map((a) => [a.key, a.actionVerb]));
    expect(verbs).toEqual({
      [ACTIONS.getAwardLetterText]: 'GET',
      [ACTIONS.saveGrantDraft]: 'CREATE',
      [ACTIONS.listGrants]: 'GET',
      [ACTIONS.getGrantStatus]: 'GET',
      [ACTIONS.buildReportPack]: 'GET',
      [ACTIONS.findRelatedContext]: 'GET',
      [ACTIONS.publishReport]: 'CREATE',
    });
    const save = manifest.modules.action.find((a) => a.key === ACTIONS.saveGrantDraft);
    expect(save?.inputs).toEqual({ grantJson: { type: 'string', required: true } });
    const publish = manifest.modules.action.find((a) => a.key === ACTIONS.publishReport);
    expect(Object.keys(publish?.inputs ?? {}).sort()).toEqual(
      ['grantId', 'narrativeMarkdown', 'periodEnd', 'periodStart'].sort(),
    );
  });

  it('exposes only declared GET actions as MCP tools', () => {
    const [mcp, ...rest] = manifest.modules['rovo:mcp'];
    expect(rest).toEqual([]);
    const verbs = new Map(manifest.modules.action.map((a) => [a.key, a.actionVerb]));
    expect(mcp?.tools.length).toBeGreaterThan(0);
    for (const tool of mcp?.tools ?? []) expect(verbs.get(tool)).toBe('GET');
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
