import { describe, expect, it, vi } from 'vitest';
import { DEFAULTS } from '../config/constants';
import { AppError } from '../config/errors';
import { ACTIONS, ENTITIES, ERROR_CODES } from '../config/keys';
import { LIMITS } from '../config/constants';
import { WARNINGS } from '../config/messages';
import { createContextService } from '../services/contextService';
import { createGrantService } from '../services/grantService';
import { createLetterService } from '../services/letterService';
import { createLinkService } from '../services/linkService';
import { createObligationService } from '../services/obligationService';
import type { ConfluencePage, GraphPort, JiraPort } from '../services/ports';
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
import { createActions } from './actions';
import type { Services } from './container';

function setup(
  page: ConfluencePage = { title: 'Award letter', text: 'Hello', truncated: false },
  getPageText = vi.fn(() => Promise.resolve(page)),
  jira: JiraPort = fakeJira({}),
) {
  const publisher = fakePublisher();
  const graph: GraphPort = {
    findRelated: vi.fn(() =>
      Promise.resolve({
        items: [{ id: 'a', kind: 'page' as const, title: 'Budget', url: 'https://x' }],
        warnings: [WARNINGS.twgIncomplete],
      }),
    ),
  };
  const storage = createMemoryStorage();
  const clock = fixedClock('2026-07-02T00:00:00.000Z');
  const deps = { storage, clock, ids: sequentialIds(), logger: silentLogger };
  const status = createStatusService({ storage, jira, clock, config: DEFAULTS });
  const services: Services = {
    config: DEFAULTS,
    logger: silentLogger,
    grants: createGrantService(deps),
    obligations: createObligationService(deps),
    links: createLinkService(deps),
    letters: createLetterService({ confluence: { getPageText }, logger: silentLogger }),
    status,
    sample: createSampleService({ ...deps, status }),
    context: createContextService({
      storage,
      graph,
      projects: { getProjectId: () => Promise.resolve('10001') },
      config: DEFAULTS,
      logger: silentLogger,
    }),
    reports: createReportService({
      ...deps,
      jira,
      publisher,
      config: DEFAULTS,
    }),
    ready: () => Promise.resolve(),
  };
  return { storage, getPageText, publisher, actions: createActions(() => services) };
}

const draftJson = {
  funder: 'Riverside Foundation',
  title: 'Reading Together 2026',
  amountMinor: 5_000_000,
  currency: 'GBP',
  periodStart: '2026-01-01',
  periodEnd: '2026-12-31',
};

describe('actions', () => {
  it('defines one handler per action key', () => {
    expect(Object.keys(setup().actions).sort()).toEqual(Object.keys(ACTIONS).sort());
  });

  it('returns the award letter text and ignores the platform context', async () => {
    const { actions, getPageText } = setup();
    const result = await actions.getAwardLetterText({ pageId: '123', context: { cloudId: 'x' } });
    expect(result).toEqual({
      ok: true,
      data: { title: 'Award letter', text: 'Hello', truncated: false },
      warnings: [],
    });
    expect(getPageText).toHaveBeenCalledWith('123');
  });

  it('finds related context with the invocation cloud id and passes warnings through', async () => {
    const { actions, storage } = setup();
    await storage.put(ENTITIES.grant, makeGrant());
    const result = await actions.findRelatedContext({
      grantId: IDS.grant,
      context: { cloudId: 'cloud' },
    });
    expect(result).toEqual({
      ok: true,
      data: { items: [{ id: 'a', kind: 'page', title: 'Budget', url: 'https://x' }] },
      warnings: [WARNINGS.twgIncomplete],
    });
  });

  it('rejects find-related-context without a cloud id', async () => {
    const { actions } = setup();
    expect(await actions.findRelatedContext({ grantId: IDS.grant })).toMatchObject({
      ok: false,
      error: { code: ERROR_CODES.validationFailed },
    });
  });

  it('warns when the letter was truncated', async () => {
    const { actions } = setup({ title: 'Long', text: 'x', truncated: true });
    expect(await actions.getAwardLetterText({ pageId: '123' })).toMatchObject({
      ok: true,
      warnings: [WARNINGS.letterTruncated],
    });
  });

  it('saves a valid grantJson as a draft', async () => {
    const { actions, storage } = setup();
    const result = await actions.saveGrantDraft({ grantJson: JSON.stringify(draftJson) });
    expect(result).toMatchObject({ ok: true, data: { status: 'draft', payload: draftJson } });
    expect(
      (
        await storage.query(ENTITIES.grant, {
          index: 'by-status-due',
          partition: ['draft'],
          limit: 10,
        })
      ).items,
    ).toHaveLength(1);
  });

  it('lists grants and computes status through the resolver handlers', async () => {
    const { actions, storage } = setup();
    await storage.put(ENTITIES.grant, makeGrant());
    expect(await actions.listGrants({ status: 'active' })).toMatchObject({
      ok: true,
      data: { items: [{ grantId: IDS.grant }] },
    });
    expect(await actions.getGrantStatus({ grantId: IDS.grant })).toMatchObject({
      ok: true,
      data: { grantId: IDS.grant },
    });
  });
});

describe('save-grant-draft failures', () => {
  const saved = async (storage: ReturnType<typeof setup>['storage']): Promise<number> =>
    (
      await storage.query(ENTITIES.grant, {
        index: 'by-status-due',
        partition: ['draft'],
        limit: 10,
      })
    ).items.length;

  it.each([
    ['a field has the wrong format', { ...draftJson, currency: 'pounds' }, ['currency']],
    [
      'several fields are bad',
      { ...draftJson, title: '', currency: 'pounds' },
      ['title', 'currency'],
    ],
    ['a required field is missing', { ...draftJson, funder: undefined }, ['funder']],
    ['the period ends before it starts', { ...draftJson, periodEnd: '2025-01-01' }, ['periodEnd']],
    ['the amount is not a whole number', { ...draftJson, amountMinor: 12.5 }, ['amountMinor']],
  ])('returns the failing field paths and saves nothing when %s', async (_case, input, fields) => {
    const { actions, storage } = setup();
    const result = await actions.saveGrantDraft({ grantJson: JSON.stringify(input) });
    expect(result).toMatchObject({ ok: false, error: { code: ERROR_CODES.validationFailed } });
    const returned = (result as { error: { fields: string[] } }).error.fields;
    expect([...returned].sort()).toEqual([...fields].sort());
    expect(await saved(storage)).toBe(0);
  });

  it.each([
    ['text that is not JSON', 'Riverside Foundation, 50,000 GBP'],
    ['a JSON array', '[]'],
  ])('rejects %s', async (_case, grantJson) => {
    const { actions, storage } = setup();
    expect(await actions.saveGrantDraft({ grantJson })).toMatchObject({
      ok: false,
      error: { code: ERROR_CODES.validationFailed },
    });
    expect(await saved(storage)).toBe(0);
  });

  it('reports grantJson as the failing field when it is not JSON', async () => {
    const { actions } = setup();
    expect(await actions.saveGrantDraft({ grantJson: '{oops' })).toMatchObject({
      error: { fields: ['grantJson'] },
    });
  });

  it('rejects a missing or oversized grantJson input', async () => {
    const { actions } = setup();
    expect(await actions.saveGrantDraft({})).toMatchObject({ ok: false });
    expect(
      await actions.saveGrantDraft({ grantJson: 'x'.repeat(LIMITS.maxGrantJsonChars + 1) }),
    ).toMatchObject({ ok: false, error: { fields: ['grantJson'] } });
  });

  it('never overwrites an existing grant, whatever grantId the model sends', async () => {
    const { actions, storage } = setup();
    await storage.put(ENTITIES.grant, makeGrant());
    const result = await actions.saveGrantDraft({
      grantJson: JSON.stringify({ ...draftJson, grantId: IDS.grant }),
    });
    expect(result).toMatchObject({ ok: true, data: { status: 'draft' } });
    expect((result as { data: { grantId: string } }).data.grantId).not.toBe(IDS.grant);
    expect(await storage.get(ENTITIES.grant, IDS.grant)).toEqual(makeGrant());
  });
});

describe('read action failures', () => {
  it('returns an error envelope when the page cannot be read', async () => {
    const getPageText = vi.fn(() =>
      Promise.reject(new AppError(ERROR_CODES.upstreamFailed, 'down', { retryable: true })),
    );
    const { actions } = setup(undefined, getPageText);
    expect(await actions.getAwardLetterText({ pageId: '123' })).toMatchObject({
      ok: false,
      error: { code: ERROR_CODES.upstreamFailed },
    });
  });

  it('rejects an empty page id before reading anything', async () => {
    const getPageText = vi.fn();
    const { actions } = setup(undefined, getPageText);
    expect(await actions.getAwardLetterText({ pageId: '' })).toMatchObject({
      ok: false,
      error: { fields: ['pageId'] },
    });
    expect(getPageText).not.toHaveBeenCalled();
  });

  it('reports an unknown grant as not found', async () => {
    const { actions } = setup();
    expect(await actions.getGrantStatus({ grantId: IDS.grant })).toMatchObject({
      ok: false,
      error: { code: ERROR_CODES.notFound },
    });
  });
});

describe('report actions', () => {
  const period = { grantId: IDS.grant, periodStart: '2026-01-01', periodEnd: '2026-06-30' };
  const jira = (truncated = false): JiraPort =>
    fakeJira({
      'PROJ-1': {
        issues: [issue('PROJ-1', { isDone: true, resolvedAt: '2026-03-01T00:00:00.000Z' })],
        truncated,
      },
    });

  async function seeded(truncated = false) {
    const ctx = setup(undefined, undefined, jira(truncated));
    const grant = makeGrant();
    await ctx.storage.put(ENTITIES.grant, {
      ...grant,
      payload: { ...grant.payload, sourcePageId: '555' },
    });
    await ctx.storage.put(ENTITIES.obligation, makeObligation());
    await ctx.storage.put(ENTITIES.link, makeLink());
    return ctx;
  }

  it('builds the pack and warns when Jira data was truncated', async () => {
    const { actions } = await seeded(true);
    expect(await actions.buildReportPack({ ...period, context: { cloudId: 'x' } })).toMatchObject({
      ok: true,
      data: { pack: { allowedKeys: ['PROJ-1'] }, truncated: true },
      warnings: [WARNINGS.jiraTruncated],
    });
  });

  it('rejects an invalid period before reading anything', async () => {
    const { actions } = await seeded();
    expect(await actions.buildReportPack({ ...period, periodEnd: '2025-01-01' })).toMatchObject({
      ok: false,
      error: { fields: ['periodEnd'] },
    });
  });

  it('publishes a cited narrative and returns the stored run', async () => {
    const { actions, publisher } = await seeded();
    const result = await actions.publishReport({
      ...period,
      narrativeMarkdown: 'Trained 1 coach [PROJ-1].',
    });
    expect(result).toMatchObject({
      ok: true,
      data: { status: 'published', reportRun: { payload: { citationCount: 1 } } },
    });
    expect(publisher.pages).toHaveLength(1);
  });

  it('returns the offending sentences and publishes nothing for a bad narrative', async () => {
    const { actions, publisher } = await seeded();
    const result = await actions.publishReport({
      ...period,
      narrativeMarkdown: 'Trained 1 coach [PROJ-1]. Reached 300 pupils.',
    });
    expect(result).toMatchObject({
      ok: true,
      data: {
        status: 'rejected',
        rejected: [{ sentence: 'Reached 300 pupils.', reason: 'missing_citation' }],
      },
    });
    expect(publisher.pages).toEqual([]);
  });
});
