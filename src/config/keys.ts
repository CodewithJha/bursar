/** Resolver names; the frontend invokes these and manifest.yml wires the handler. */
export const RESOLVERS = {
  ping: 'ping',
  getPublicConfig: 'getPublicConfig',
  listGrants: 'listGrants',
  getGrant: 'getGrant',
  saveGrant: 'saveGrant',
  activateGrant: 'activateGrant',
  closeGrant: 'closeGrant',
  reopenGrant: 'reopenGrant',
  saveObligation: 'saveObligation',
  linkWork: 'linkWork',
  unlinkWork: 'unlinkWork',
  getGrantStatus: 'getGrantStatus',
  findRelatedContext: 'findRelatedContext',
  buildReportPack: 'buildReportPack',
  publishReport: 'publishReport',
  loadSampleGrants: 'loadSampleGrants',
} as const;

export const PING_REPLY = 'pong';

/** Rovo action keys, by the name of their exported handler; must equal `modules.action[].key` in manifest.yml. */
export const ACTIONS = {
  getAwardLetterText: 'get-award-letter-text',
  saveGrantDraft: 'save-grant-draft',
  listGrants: 'list-grants',
  getGrantStatus: 'get-grant-status',
  buildReportPack: 'build-report-pack',
  findRelatedContext: 'find-related-context',
  publishReport: 'publish-report',
} as const;

/** Custom Entity Store entity names; must equal `app.storage.entities[].name` in manifest.yml. */
export const ENTITIES = {
  grant: 'grant',
  obligation: 'obligation',
  link: 'link',
  reportRun: 'reportrun',
} as const;

/** Plain key-value keys (not entities). */
export const STORAGE_KEYS = {
  schemaMeta: 'meta:schema',
  migrationLock: 'meta:migration-lock',
} as const;

/** Declared indexes; must equal `app.storage.entities[].indexes` in manifest.yml. */
export const INDEXES = {
  grantByStatusDue: {
    entity: ENTITIES.grant,
    name: 'by-status-due',
    partition: ['status'],
    range: ['nextReportDue'],
  },
  obligationByGrant: {
    entity: ENTITIES.obligation,
    name: 'by-grant',
    partition: ['grantId'],
    range: ['createdAt'],
  },
  linkByObligation: {
    entity: ENTITIES.link,
    name: 'by-obligation',
    partition: ['obligationId'],
    range: ['createdAt'],
  },
  reportRunByGrant: {
    entity: ENTITIES.reportRun,
    name: 'by-grant',
    partition: ['grantId'],
    range: ['createdAt'],
  },
} as const;

export const ERROR_CODES = {
  validationFailed: 'VALIDATION_FAILED',
  notFound: 'NOT_FOUND',
  configInvalid: 'CONFIG_INVALID',
  storageFailed: 'STORAGE_FAILED',
  upstreamFailed: 'UPSTREAM_FAILED',
  migrationFailed: 'MIGRATION_FAILED',
  internal: 'INTERNAL',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];
