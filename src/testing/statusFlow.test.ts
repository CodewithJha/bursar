import { beforeEach, describe, expect, it } from 'vitest';
import { createJiraAdapter, type JiraSearchBody } from '../adapters/jira/jiraAdapter';
import { DEFAULTS } from '../config/constants';
import type { Config } from '../config/env';
import { ENTITIES } from '../config/keys';
import { createStatusService } from '../services/statusService';
import { httpResponse, noSleep, queuedSender } from './fakes/http';
import { createMemoryStorage } from './fakes/memoryStorage';
import { fixedClock, silentLogger } from './fakes/ports';
import {
  JIRA_BLOCKED_ISSUE,
  JIRA_DONE_ISSUE,
  JIRA_UNBLOCKED_ISSUE,
  jiraPage,
} from './fixtures/jira';
import { IDS, makeGrant, makeLink, makeObligation } from './fixtures/records';

// Real Jira adapter and status service over fixture HTTP responses: the path getGrantStatus takes in production.
function statusWith(
  overrides: Partial<Config>,
  storage: ReturnType<typeof createMemoryStorage>,
  ...queue: Parameters<typeof queuedSender<[JiraSearchBody]>>
) {
  const sender = queuedSender<[JiraSearchBody]>(...queue);
  const config = { ...DEFAULTS, ...overrides };
  const jira = createJiraAdapter({
    send: sender.send,
    config,
    logger: silentLogger,
    sleep: noSleep,
  });
  const clock = fixedClock('2026-07-02T00:00:00.000Z');
  return { service: createStatusService({ storage, jira, clock, config }), calls: sender.calls };
}

describe('grant status over the Jira adapter', () => {
  let storage: ReturnType<typeof createMemoryStorage>;
  beforeEach(async () => {
    storage = createMemoryStorage();
    await storage.put(ENTITIES.grant, makeGrant());
    await storage.put(ENTITIES.obligation, makeObligation());
    await storage.put(ENTITIES.link, makeLink());
  });

  it('survives a 429, reads every page and computes progress and blockers', async () => {
    const { service, calls } = statusWith(
      { jiraMaxPages: 5 },
      storage,
      httpResponse(429, {}, { 'Retry-After': '1' }),
      httpResponse(200, jiraPage([JIRA_DONE_ISSUE, JIRA_BLOCKED_ISSUE], 'next')),
      httpResponse(200, jiraPage([JIRA_UNBLOCKED_ISSUE])),
    );
    const status = await service.getGrantStatus(IDS.grant);
    expect(calls).toHaveLength(3);
    expect(status).toMatchObject({
      truncated: false,
      progress: { mode: 'count', done: 1, total: 3 },
      health: { status: 'at_risk' },
    });
    expect(status.health.reasons.map((reason) => reason.code)).toContain('blocked_work');
  });

  it('marks the status truncated when the page cap stops the search', async () => {
    const { service, calls } = statusWith(
      { jiraMaxPages: 1 },
      storage,
      httpResponse(200, jiraPage([JIRA_DONE_ISSUE], 'more')),
    );
    const status = await service.getGrantStatus(IDS.grant);
    expect(calls).toHaveLength(1);
    expect(status).toMatchObject({
      truncated: true,
      progress: { mode: 'count', done: 1, total: 1 },
    });
  });

  it('weights by story points when the opt-in flag is on', async () => {
    const { service } = statusWith(
      { progressByPoints: true },
      storage,
      httpResponse(200, jiraPage([JIRA_DONE_ISSUE])),
    );
    expect((await service.getGrantStatus(IDS.grant)).progress).toMatchObject({
      mode: 'points',
      done: 5,
      total: 5,
    });
  });

  it('returns a partial status when Jira keeps returning 503', async () => {
    const { service } = statusWith(
      { jiraMaxPages: 5 },
      storage,
      httpResponse(503),
      httpResponse(503),
      httpResponse(503),
    );
    expect(await service.getGrantStatus(IDS.grant)).toMatchObject({
      unavailableLinks: 1,
      truncated: false,
      progress: { unlinked: true },
    });
  });
});
