import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULTS } from '../config/constants';
import { AppError } from '../config/errors';
import { ENTITIES, ERROR_CODES, INDEXES } from '../config/keys';
import { REPORT_TEXT } from '../config/messages';
import {
  fakePublisher,
  fakeJira,
  fixedClock,
  issue,
  sequentialIds,
  silentLogger,
} from '../testing/fakes/ports';
import { createMemoryStorage } from '../testing/fakes/memoryStorage';
import { IDS, makeGrant, makeLink, makeObligation } from '../testing/fixtures/records';
import type { JiraPort } from './ports';
import { createReportService, defaultNarrative } from './reportService';

const period = { periodStart: '2026-01-01', periodEnd: '2026-06-30' };
const request = { grantId: IDS.grant, ...period };
const done = (key: string, resolvedAt: string) => issue(key, { isDone: true, resolvedAt });

async function setup(
  jira: JiraPort = fakeJira({
    'PROJ-1': {
      issues: [
        done('PROJ-1', '2026-02-10T09:00:00.000Z'),
        done('PROJ-2', '2026-03-01T09:00:00.000Z'),
        done('PROJ-3', '2026-09-01T09:00:00.000Z'),
        issue('PROJ-4'),
      ],
    },
  }),
  grant = makeGrant({ payload: { ...makeGrant().payload, sourcePageId: '555' } }),
) {
  const storage = createMemoryStorage();
  const publisher = fakePublisher();
  const service = createReportService({
    storage,
    jira,
    publisher,
    clock: fixedClock('2026-07-02T10:30:45.000Z'),
    ids: sequentialIds(),
    logger: silentLogger,
    config: DEFAULTS,
  });
  await storage.put(ENTITIES.grant, grant);
  await storage.put(
    ENTITIES.obligation,
    makeObligation({ payload: { title: 'Train coaches', target: 3 } }),
  );
  await storage.put(ENTITIES.link, makeLink());
  return { storage, publisher, service };
}

describe('reportService.buildPack', () => {
  it('lists only issues completed in the period and flags the gap against the target', async () => {
    const { service } = await setup();
    const { pack, truncated } = await service.buildPack(request);
    expect(pack.allowedKeys).toEqual(['PROJ-1', 'PROJ-2']);
    expect(pack.gaps).toEqual([
      { obligationId: IDS.obligation, title: 'Train coaches', completed: 2, target: 3 },
    ]);
    expect(truncated).toBe(false);
  });

  it('ignores report and restriction obligations', async () => {
    const { service, storage } = await setup();
    await storage.put(
      ENTITIES.obligation,
      makeObligation({ obligationId: IDS.obligation2, kind: 'report' }),
    );
    expect((await service.buildPack(request)).pack.items).toHaveLength(1);
  });

  it('returns an empty pack for a grant with no obligations', async () => {
    const { service, storage } = await setup();
    await storage.remove(ENTITIES.obligation, IDS.obligation);
    expect((await service.buildPack(request)).pack).toEqual({
      period: { start: '2026-01-01', end: '2026-06-30' },
      items: [],
      gaps: [],
      allowedKeys: [],
    });
  });

  it('reports truncated and unavailable Jira data instead of hiding it', async () => {
    const truncated = await setup(
      fakeJira({ 'PROJ-1': { issues: [], truncated: true, pages: 5 } }),
    );
    expect(await truncated.service.buildPack(request)).toMatchObject({ truncated: true });
    const unavailable = await setup({
      searchLinkedIssues: () => Promise.reject(new AppError(ERROR_CODES.upstreamFailed, 'down')),
    });
    expect(await unavailable.service.buildPack(request)).toMatchObject({
      unavailableLinks: 1,
      pack: { items: [{ completed: [] }] },
    });
  });

  it('fails with not found for an unknown grant', async () => {
    const { service } = await setup();
    await expect(service.buildPack({ ...request, grantId: IDS.grant2 })).rejects.toMatchObject({
      code: ERROR_CODES.notFound,
    });
  });
});

describe('reportService.publish', () => {
  let ctx: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => {
    ctx = await setup();
  });

  it('publishes a narrative whose citations are all in the pack', async () => {
    const result = await ctx.service.publish({
      ...request,
      narrativeMarkdown: 'We trained 2 coaches [PROJ-1] [PROJ-2].',
    });
    expect(result).toMatchObject({ status: 'published' });
    expect(ctx.publisher.pages).toHaveLength(1);
    expect(ctx.publisher.pages[0]).toMatchObject({
      parentPageId: '555',
      title: 'Reading Together 2026: report for 2026-01-01 to 2026-06-30 (2026-07-02 10:30:45)',
      incomplete: false,
    });
  });

  it('rejects an unknown citation and returns the offending sentence without publishing', async () => {
    const result = await ctx.service.publish({
      ...request,
      narrativeMarkdown: 'Trained 2 coaches [PROJ-1]. Reached 90 pupils [PROJ-99].',
    });
    expect(result).toEqual({
      status: 'rejected',
      rejected: [
        {
          sentence: 'Reached 90 pupils [PROJ-99].',
          reason: 'unknown_citation',
          unknownKeys: ['PROJ-99'],
        },
      ],
    });
    expect(ctx.publisher.pages).toEqual([]);
  });

  it('rejects a key that is real in Jira but outside the period', async () => {
    const result = await ctx.service.publish({
      ...request,
      narrativeMarkdown: 'We trained 1 coach [PROJ-3].',
    });
    expect(result).toMatchObject({ status: 'rejected', rejected: [{ unknownKeys: ['PROJ-3'] }] });
  });

  it('rejects an uncited claim', async () => {
    const result = await ctx.service.publish({
      ...request,
      narrativeMarkdown: 'We trained 40 coaches.',
    });
    expect(result).toEqual({
      status: 'rejected',
      rejected: [
        { sentence: 'We trained 40 coaches.', reason: 'missing_citation', unknownKeys: [] },
      ],
    });
  });

  it('writes a cited narrative from the pack when none is sent', async () => {
    const result = await ctx.service.publish(request);
    expect(result).toMatchObject({ status: 'published' });
    expect(ctx.publisher.pages[0]?.narrative).toBe('Train coaches: 2 completed [PROJ-1] [PROJ-2].');
  });

  it('says nothing was completed when the pack has no completed work', async () => {
    const empty = await setup(fakeJira({ 'PROJ-1': { issues: [issue('PROJ-4')] } }));
    expect(await empty.service.publish(request)).toMatchObject({ status: 'published' });
    expect(empty.publisher.pages[0]?.narrative).toBe(REPORT_TEXT.nothingCompleted);
  });

  it('marks the page incomplete when Jira data was truncated', async () => {
    const cut = await setup(fakeJira({ 'PROJ-1': { issues: [], truncated: true } }));
    await cut.service.publish(request);
    expect(cut.publisher.pages[0]?.incomplete).toBe(true);
  });

  it('refuses an empty pack and a grant without a source page', async () => {
    await ctx.storage.remove(ENTITIES.obligation, IDS.obligation);
    await expect(ctx.service.publish(request)).rejects.toMatchObject({
      code: ERROR_CODES.validationFailed,
      fields: ['grantId'],
    });
    const bare = await setup(undefined, makeGrant());
    await expect(bare.service.publish(request)).rejects.toMatchObject({
      code: ERROR_CODES.validationFailed,
      fields: ['sourcePageId'],
    });
    expect(bare.publisher.pages).toEqual([]);
  });
});

describe('reportrun records', () => {
  const runs = async (storage: Awaited<ReturnType<typeof setup>>['storage']) =>
    (
      await storage.query(ENTITIES.reportRun, {
        index: INDEXES.reportRunByGrant.name,
        partition: [IDS.grant],
        limit: 10,
      })
    ).items;

  it('stores a published run with the page link and the counts', async () => {
    const ctx = await setup();
    const result = await ctx.service.publish({
      ...request,
      narrativeMarkdown: 'We trained 2 coaches [PROJ-1] [PROJ-2].',
    });
    const [stored] = await runs(ctx.storage);
    expect(result).toEqual({ status: 'published', reportRun: stored });
    expect(stored?.payload).toEqual({
      ...period,
      status: 'published',
      confluencePageId: '1001',
      confluenceUrl: 'https://example.atlassian.net/wiki/pages/1001',
      citationCount: 2,
      gapsCount: 1,
    });
  });

  it('stores nothing when the narrative is rejected', async () => {
    const ctx = await setup();
    await ctx.service.publish({ ...request, narrativeMarkdown: 'We trained 2 coaches.' });
    expect(await runs(ctx.storage)).toEqual([]);
  });

  it('stores a failed run and rethrows when Confluence refuses the page', async () => {
    const ctx = await setup();
    const boom = new AppError(ERROR_CODES.upstreamFailed, 'down');
    ctx.publisher.createReportPage = () => Promise.reject(boom);
    await expect(ctx.service.publish(request)).rejects.toBe(boom);
    const stored = await runs(ctx.storage);
    expect(stored).toHaveLength(1);
    expect(stored[0]?.payload).toMatchObject({ status: 'failed', citationCount: 2 });
    expect(stored[0]?.payload.confluenceUrl).toBeUndefined();
  });
});

describe('defaultNarrative', () => {
  it('cites every completed issue', () => {
    expect(
      defaultNarrative({
        period: { start: 'a', end: 'b' },
        items: [
          {
            obligationId: 'x',
            title: 'T',
            kind: 'deliverable',
            target: undefined,
            unit: undefined,
            completed: [{ key: 'A-1', summary: '' }],
          },
        ],
        gaps: [],
        allowedKeys: ['A-1'],
      }),
    ).toBe('T: 1 completed [A-1].');
  });
});
