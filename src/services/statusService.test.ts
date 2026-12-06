import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULTS } from '../config/constants';
import { ENTITIES, ERROR_CODES } from '../config/keys';
import { createMemoryStorage } from '../testing/fakes/memoryStorage';
import { fakeJira, fixedClock, issue } from '../testing/fakes/ports';
import { IDS, makeGrant, makeLink, makeObligation } from '../testing/fixtures/records';
import { AppError } from '../config/errors';
import type { JiraPort } from './ports';
import { createStatusService } from './statusService';

const clock = fixedClock('2026-07-02T00:00:00.000Z');
const config = { ...DEFAULTS, jiraMaxPages: 3 };

async function seed(storage: ReturnType<typeof createMemoryStorage>) {
  await storage.put(ENTITIES.grant, makeGrant());
  await storage.put(ENTITIES.obligation, makeObligation());
  await storage.put(
    ENTITIES.obligation,
    makeObligation({
      obligationId: IDS.obligation2,
      kind: 'report',
      dueDate: '2026-07-20',
      createdAt: '2026-01-16T10:00:00.000Z',
    }),
  );
  await storage.put(ENTITIES.link, makeLink());
  await storage.put(
    ENTITIES.link,
    makeLink({
      linkId: IDS.link2,
      createdAt: '2026-01-16T10:00:00.000Z',
      payload: { type: 'issue', value: 'PROJ-9' },
    }),
  );
}

describe('statusService', () => {
  let storage: ReturnType<typeof createMemoryStorage>;
  beforeEach(async () => {
    storage = createMemoryStorage();
    await seed(storage);
  });

  it('computes progress and health from linked work, deduplicating across links', async () => {
    const jira = fakeJira({
      'PROJ-1': {
        issues: [
          issue('PROJ-2', { isDone: true, resolvedAt: '2026-05-01T08:00:00.000Z' }),
          issue('PROJ-3'),
        ],
      },
      'PROJ-9': {
        issues: [issue('PROJ-3', { isDone: true, resolvedAt: '2026-06-01T08:00:00.000Z' })],
      },
    });
    const status = await createStatusService({ storage, jira, clock, config }).getGrantStatus(
      IDS.grant,
    );
    expect(status).toMatchObject({
      grantId: IDS.grant,
      asOf: '2026-07-02',
      daysToNextReport: 18,
      truncated: false,
      progress: { done: 2, total: 2, ratio: 1 },
      health: { status: 'complete' },
    });
    expect(status.obligations).toHaveLength(1);
    expect(status.obligations[0]).toMatchObject({
      obligationId: IDS.obligation,
      kind: 'deliverable',
    });
  });

  it('saves a health summary on the grant without touching updatedAt', async () => {
    const jira = fakeJira({
      'PROJ-1': { issues: [issue('PROJ-2', { isBlocked: true })] },
      'PROJ-9': { issues: [] },
    });
    const status = await createStatusService({ storage, jira, clock, config }).getGrantStatus(
      IDS.grant,
    );
    const stored = await storage.get(ENTITIES.grant, IDS.grant);
    expect(stored?.payload.health).toEqual({
      status: status.health.status,
      reasons: status.health.reasons,
      computedAt: '2026-07-02T00:00:00.000Z',
    });
    expect(stored?.payload.updatedAt).toBe(makeGrant().payload.updatedAt);
  });

  it('flags blocked and overdue work as at risk', async () => {
    const jira = fakeJira({
      'PROJ-1': {
        issues: [issue('PROJ-2', { isBlocked: true }), issue('PROJ-3', { dueDate: '2026-06-01' })],
      },
      'PROJ-9': { issues: [] },
    });
    const { health } = await createStatusService({ storage, jira, clock, config }).getGrantStatus(
      IDS.grant,
    );
    expect(health.status).toBe('at_risk');
    expect(health.reasons.map((r) => r.code)).toEqual(
      expect.arrayContaining(['blocked_work', 'overdue_work']),
    );
  });

  it('reports unlinked when an obligation has no links', async () => {
    await storage.remove(ENTITIES.link, IDS.link);
    await storage.remove(ENTITIES.link, IDS.link2);
    const jira = fakeJira({});
    const status = await createStatusService({ storage, jira, clock, config }).getGrantStatus(
      IDS.grant,
    );
    expect(status.health.status).toBe('unlinked');
    expect(jira.calls).toEqual([]);
  });

  it('shares one page budget across links and sets truncated when it runs out', async () => {
    const jira = fakeJira({
      'PROJ-1': { issues: [issue('PROJ-2')], pages: 3, truncated: true },
      'PROJ-9': { issues: [issue('PROJ-3')] },
    });
    const status = await createStatusService({ storage, jira, clock, config }).getGrantStatus(
      IDS.grant,
    );
    expect(status.truncated).toBe(true);
    expect(jira.calls).toEqual([{ value: 'PROJ-1', maxPages: 3 }]);
    expect(status.progress.total).toBe(1);
  });

  it('passes the remaining budget to the next link', async () => {
    const jira = fakeJira({
      'PROJ-1': { issues: [issue('PROJ-2')], pages: 2 },
      'PROJ-9': { issues: [issue('PROJ-3')] },
    });
    const status = await createStatusService({ storage, jira, clock, config }).getGrantStatus(
      IDS.grant,
    );
    expect(jira.calls.map((c) => c.maxPages)).toEqual([3, 1]);
    expect(status.truncated).toBe(false);
  });

  it('fails with not found for an unknown grant and propagates unexpected errors', async () => {
    const service = createStatusService({ storage, jira: fakeJira({}), clock, config });
    await expect(service.getGrantStatus(IDS.grant2)).rejects.toMatchObject({
      code: ERROR_CODES.notFound,
    });
    await expect(service.getGrantStatus(IDS.grant)).rejects.toThrow('no answer');
  });

  it('returns partial status and counts the links Jira could not serve', async () => {
    const real = fakeJira({ 'PROJ-9': { issues: [issue('PROJ-3', { isDone: true })] } });
    const jira: JiraPort = {
      searchLinkedIssues: (link, pages) =>
        link.value === 'PROJ-1'
          ? Promise.reject(new AppError(ERROR_CODES.upstreamFailed, 'down', { retryable: true }))
          : real.searchLinkedIssues(link, pages),
    };
    const status = await createStatusService({ storage, jira, clock, config }).getGrantStatus(
      IDS.grant,
    );
    expect(status).toMatchObject({ unavailableLinks: 1, progress: { done: 1, total: 1 } });
  });
});
