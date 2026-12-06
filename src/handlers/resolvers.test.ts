import { describe, expect, it, vi } from 'vitest';
import { DEFAULTS } from '../config/constants';
import { AppError } from '../config/errors';
import { ERROR_CODES, ENTITIES, PING_REPLY, RESOLVERS } from '../config/keys';
import { WARNINGS } from '../config/messages';
import { resolverRequests } from '../contracts';
import { createGrantService } from '../services/grantService';
import { createLetterService } from '../services/letterService';
import { createLinkService } from '../services/linkService';
import { createObligationService } from '../services/obligationService';
import type { JiraPort } from '../services/ports';
import { createReportService } from '../services/reportService';
import { createSampleService } from '../services/sampleService';
import { createStatusService } from '../services/statusService';
import { createMemoryStorage } from '../testing/fakes/memoryStorage';
import {
  fakeJira,
  fakePublisher,
  fixedClock,
  issue,
  sequentialIds,
  silentLogger,
} from '../testing/fakes/ports';
import { IDS, makeGrant, makeLink, makeObligation } from '../testing/fixtures/records';
import type { Services } from './container';
import { createHandlers, handler, ping } from './resolvers';

function setup(jiraPages = 1, truncated = false, failing = false) {
  const storage = createMemoryStorage();
  const clock = fixedClock('2026-07-02T00:00:00.000Z');
  const deps = { storage, clock, ids: sequentialIds(), logger: silentLogger };
  const answers = fakeJira({
    'PROJ-1': { issues: [issue('PROJ-2')], pages: jiraPages, truncated },
  });
  const jira: JiraPort = failing
    ? {
        searchLinkedIssues: () =>
          Promise.reject(new AppError(ERROR_CODES.upstreamFailed, 'down', { retryable: true })),
      }
    : answers;
  const status = createStatusService({ storage, jira, clock, config: DEFAULTS });
  const ready = vi.fn(() => Promise.resolve());
  const services: Services = {
    config: DEFAULTS,
    logger: silentLogger,
    grants: createGrantService(deps),
    obligations: createObligationService(deps),
    links: createLinkService(deps),
    letters: createLetterService({ confluence: { getPageText: vi.fn() }, logger: silentLogger }),
    status,
    reports: createReportService({
      ...deps,
      jira: fakeJira({}),
      publisher: fakePublisher(),
      config: DEFAULTS,
    }),
    sample: createSampleService({ ...deps, status }),
    context: { findRelated: vi.fn(() => Promise.resolve({ items: [], warnings: [] })) },
    ready,
  };
  return { storage, ready, handlers: createHandlers(() => services) };
}

const grantInput = {
  funder: 'Riverside Foundation',
  title: 'Reading Together 2026',
  amountMinor: 5_000_000,
  currency: 'GBP',
  periodStart: '2026-01-01',
  periodEnd: '2026-12-31',
};

const call = async (
  handlers: ReturnType<typeof createHandlers>,
  name: string,
  payload?: unknown,
): Promise<{ ok: boolean; [key: string]: unknown }> => {
  const handle = handlers[name];
  if (!handle) throw new Error(`no handler ${name}`);
  return handle(payload);
};

describe('ping', () => {
  it('returns the success envelope', () => {
    expect(ping()).toEqual({ ok: true, data: PING_REPLY, warnings: [] });
  });
});

describe('resolver wiring', () => {
  it('defines a handler for every request schema, ping and getPublicConfig, and registers them with Forge', () => {
    const names = [...Object.keys(resolverRequests), RESOLVERS.ping, RESOLVERS.getPublicConfig];
    expect(Object.values(RESOLVERS).sort()).toEqual(names.sort());
    expect(Object.keys(setup().handlers).sort()).toEqual(names.sort());
    expect(typeof handler).toBe('function');
  });
});

describe('resolvers', () => {
  it('runs the grant, obligation, link and status flow through the envelope', async () => {
    const { handlers } = setup();
    const saved = await call(handlers, RESOLVERS.saveGrant, grantInput);
    const grantId = (saved as unknown as { data: { grantId: string } }).data.grantId;
    expect(await call(handlers, RESOLVERS.activateGrant, { grantId })).toMatchObject({ ok: true });
    const obligation = await call(handlers, RESOLVERS.saveObligation, {
      grantId,
      kind: 'deliverable',
      title: 'Train coaches',
    });
    const obligationId = (obligation as unknown as { data: { obligationId: string } }).data
      .obligationId;
    expect(
      await call(handlers, RESOLVERS.linkWork, {
        grantId,
        obligationId,
        type: 'epic',
        value: 'PROJ-1',
      }),
    ).toMatchObject({ ok: true });
    expect(await call(handlers, RESOLVERS.getGrant, { grantId })).toMatchObject({
      ok: true,
      data: { obligations: [{ obligationId }], links: [{ obligationId }] },
    });
    expect(await call(handlers, RESOLVERS.listGrants, {})).toMatchObject({
      ok: true,
      data: { items: [{ grantId }] },
    });
    expect(await call(handlers, RESOLVERS.getGrantStatus, { grantId })).toMatchObject({
      ok: true,
      data: { progress: { total: 1 } },
      warnings: [],
    });
  });

  it('waits for migrations before running a resolver, but not for validation errors', async () => {
    const { handlers, ready } = setup();
    await call(handlers, RESOLVERS.getGrant, { grantId: 'nope' });
    expect(ready).not.toHaveBeenCalled();
    await call(handlers, RESOLVERS.listGrants, {});
    expect(ready).toHaveBeenCalledTimes(1);
  });

  it('returns an error envelope when migrations fail', async () => {
    const { handlers, ready } = setup();
    ready.mockRejectedValueOnce(
      new AppError(ERROR_CODES.migrationFailed, 'x', { retryable: true }),
    );
    expect(await call(handlers, RESOLVERS.listGrants, {})).toMatchObject({
      ok: false,
      error: { code: ERROR_CODES.migrationFailed },
    });
  });

  it('closes and reopens a grant through the envelope', async () => {
    const { handlers, storage } = setup();
    await storage.put(ENTITIES.grant, makeGrant());
    expect(await call(handlers, RESOLVERS.closeGrant, { grantId: IDS.grant })).toMatchObject({
      ok: true,
      data: { status: 'closed' },
    });
    expect(await call(handlers, RESOLVERS.reopenGrant, { grantId: IDS.grant })).toMatchObject({
      ok: true,
      data: { status: 'active' },
    });
  });

  it('loads sample grants once', async () => {
    const { handlers } = setup();
    expect(await call(handlers, RESOLVERS.loadSampleGrants, {})).toMatchObject({
      ok: true,
      data: { created: 4 },
    });
    expect(await call(handlers, RESOLVERS.loadSampleGrants, {})).toMatchObject({
      data: { created: 0 },
    });
  });

  it('removes a link', async () => {
    const { handlers, storage } = setup();
    await storage.put(ENTITIES.link, makeLink());
    expect(await call(handlers, RESOLVERS.unlinkWork, { linkId: IDS.link })).toMatchObject({
      ok: true,
      data: null,
    });
    expect(await storage.get(ENTITIES.link, IDS.link)).toBeUndefined();
  });

  it('adds a warning when Jira data is truncated', async () => {
    const { handlers, storage } = setup(DEFAULTS.jiraMaxPages, true);
    await storage.put(ENTITIES.grant, makeGrant());
    await storage.put(ENTITIES.obligation, makeObligation());
    await storage.put(ENTITIES.link, makeLink());
    expect(await call(handlers, RESOLVERS.getGrantStatus, { grantId: IDS.grant })).toMatchObject({
      ok: true,
      data: { truncated: true },
      warnings: [WARNINGS.jiraTruncated],
    });
  });

  it('warns when a Jira link failed instead of failing the call', async () => {
    const { handlers, storage } = setup(1, false, true);
    await storage.put(ENTITIES.grant, makeGrant());
    await storage.put(ENTITIES.obligation, makeObligation());
    await storage.put(ENTITIES.link, makeLink());
    expect(await call(handlers, RESOLVERS.getGrantStatus, { grantId: IDS.grant })).toMatchObject({
      ok: true,
      data: { unavailableLinks: 1 },
      warnings: [WARNINGS.jiraLinkFailed],
    });
  });

  it('returns field paths for invalid input', async () => {
    const { handlers } = setup();
    expect(
      await call(handlers, RESOLVERS.saveGrant, { ...grantInput, currency: 'pounds' }),
    ).toMatchObject({
      ok: false,
      error: { code: ERROR_CODES.validationFailed, fields: ['currency'] },
    });
    expect(await call(handlers, RESOLVERS.getGrant, { grantId: 'nope' })).toMatchObject({
      ok: false,
      error: { code: ERROR_CODES.validationFailed },
    });
  });

  it('maps service errors to user-safe envelopes', async () => {
    const { handlers } = setup();
    expect(await call(handlers, RESOLVERS.getGrant, { grantId: IDS.grant })).toMatchObject({
      ok: false,
      error: { code: ERROR_CODES.notFound, fields: [] },
    });
  });

  it('hides unexpected errors behind INTERNAL', async () => {
    const handlers = createHandlers(() => {
      throw new Error('secret detail');
    });
    const result = await call(handlers, RESOLVERS.getGrant, { grantId: IDS.grant });
    expect(result).toMatchObject({ ok: false, error: { code: ERROR_CODES.internal } });
    expect(JSON.stringify(result)).not.toContain('secret detail');
  });

  it('returns only the allow-listed public config', async () => {
    const { handlers } = setup();
    const result = await call(handlers, RESOLVERS.getPublicConfig);
    expect(result).toMatchObject({
      ok: true,
      data: {
        featureTwg: DEFAULTS.featureTwg,
        reportLeadDays: DEFAULTS.reportLeadDays,
      },
    });
    expect(Object.keys((result as unknown as { data: object }).data)).toHaveLength(2);
  });
});
