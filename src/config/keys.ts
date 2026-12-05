/** Resolver names; the frontend invokes these and manifest.yml wires the handler. */
export const RESOLVERS = { ping: 'ping' } as const;

export const PING_REPLY = 'pong';

/** Custom Entity Store entity names; must equal `app.storage.entities[].name` in manifest.yml. */
export const ENTITIES = {
  grant: 'grant',
  obligation: 'obligation',
  link: 'link',
  reportRun: 'reportrun',
} as const;

/** Plain key-value keys (not entities). */
export const STORAGE_KEYS = { schemaMeta: 'meta:schema' } as const;

export const ERROR_CODES = {
  validationFailed: 'VALIDATION_FAILED',
  notFound: 'NOT_FOUND',
  configInvalid: 'CONFIG_INVALID',
  storageFailed: 'STORAGE_FAILED',
  migrationFailed: 'MIGRATION_FAILED',
  internal: 'INTERNAL',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];
