import { describe, expect, it } from 'vitest';
import { TWG_PAGE_SIZE } from '../../config/constants';
import { WARNINGS } from '../../config/messages';
import { httpResponse, noSleep, queuedSender } from '../../testing/fakes/http';
import { createLogger } from '../../observability/logger';
import { silentLogger } from '../../testing/fakes/ports';
import { createTwgAdapter } from './twgAdapter';

type Args = [string, Record<string, unknown>];

const connection = (field: string, nodes: unknown[], next?: string): unknown => ({
  data: {
    [field]: {
      edges: nodes.map((node) => ({ node })),
      pageInfo: { hasNextPage: next !== undefined, endCursor: next ?? null },
    },
  },
});

const page = { id: 'ari:p1', title: 'Budget', webUrl: 'https://x/wiki/p1' };
const person = { id: 'ari:u1', name: 'Asha Rao' };
const work = { id: 'ari:i1', key: 'PROJ-1', summary: 'Train coaches', webUrl: 'https://x/PROJ-1' };
const target = { cloudId: 'cloud', pageId: '77', projectIds: ['10001'] };

function setup(maxPages: number, ...queue: Parameters<typeof queuedSender<Args>>) {
  const sender = queuedSender<Args>(...queue);
  const adapter = createTwgAdapter({
    send: sender.send,
    config: { twgMaxPages: maxPages },
    logger: silentLogger,
    sleep: noSleep,
  });
  return { adapter, calls: sender.calls };
}

describe('createTwgAdapter', () => {
  it('queries pages, contributors and project work with ARIs and the page size', async () => {
    const { adapter, calls } = setup(
      1,
      httpResponse(200, connection('confluencePageLinkedConfluencePages', [page])),
      httpResponse(200, connection('confluencePageContributors', [person])),
      httpResponse(200, connection('jiraSpaceWorkItems', [work])),
    );
    const result = await adapter.findRelated(target);
    expect(result.warnings).toEqual([]);
    expect(result.items).toEqual([
      { id: 'ari:p1', kind: 'page', title: 'Budget', url: 'https://x/wiki/p1' },
      { id: 'ari:u1', kind: 'person', title: 'Asha Rao' },
      { id: 'ari:i1', kind: 'issue', title: 'PROJ-1 Train coaches', url: 'https://x/PROJ-1' },
    ]);
    expect(calls.map(([, variables]) => variables)).toEqual([
      { id: 'ari:cloud:confluence:cloud:page/77', first: TWG_PAGE_SIZE, after: undefined },
      { id: 'ari:cloud:confluence:cloud:page/77', first: TWG_PAGE_SIZE, after: undefined },
      { spaceAri: 'ari:cloud:jira:cloud:project/10001', first: TWG_PAGE_SIZE, after: undefined },
    ]);
  });

  it('skips the page queries when the grant has no award-letter page', async () => {
    const { adapter, calls } = setup(
      1,
      httpResponse(200, connection('jiraSpaceWorkItems', [work])),
    );
    await adapter.findRelated({ cloudId: 'cloud', projectIds: ['10001'] });
    expect(calls).toHaveLength(1);
  });

  it('follows endCursor, then flags incomplete when the page cap is reached', async () => {
    const { adapter, calls } = setup(
      2,
      httpResponse(200, connection('jiraSpaceWorkItems', [work], 'c1')),
      httpResponse(200, connection('jiraSpaceWorkItems', [work], 'c2')),
    );
    const result = await adapter.findRelated({ cloudId: 'cloud', projectIds: ['1'] });
    expect(calls[1]?.[1]).toMatchObject({ after: 'c1' });
    expect(result.items).toHaveLength(2);
    expect(result.warnings).toEqual([WARNINGS.twgIncomplete]);
  });

  it('keeps the data and flags incomplete when a 200 response carries errors', async () => {
    const body = {
      ...(connection('jiraSpaceWorkItems', [work]) as object),
      errors: [{ message: 'x' }],
    };
    const { adapter } = setup(1, httpResponse(200, body));
    const result = await adapter.findRelated({ cloudId: 'cloud', projectIds: ['1'] });
    expect(result.items).toHaveLength(1);
    expect(result.warnings).toEqual([WARNINGS.twgIncomplete]);
  });

  it('logs the platform errors when a response has errors and no usable connection', async () => {
    const lines: string[] = [];
    const sender = queuedSender<Args>(
      httpResponse(200, { data: {}, errors: [{ message: 'bad operation name' }] }),
    );
    const adapter = createTwgAdapter({
      send: sender.send,
      config: { twgMaxPages: 1 },
      logger: createLogger('warn', 'test', (line) => lines.push(line)),
      sleep: noSleep,
    });
    const result = await adapter.findRelated({ cloudId: 'cloud', projectIds: ['1'] });
    expect(result.warnings).toEqual([WARNINGS.twgIncomplete]);
    expect(lines.map((line): unknown => JSON.parse(line))).toEqual([
      expect.objectContaining({
        event: 'twg.spaceWorkItems.errors',
        count: 1,
        message: 'bad operation name',
      }),
    ]);
  });

  it('returns the other queries when one fails, and drops nodes of an unexpected shape', async () => {
    const { adapter } = setup(
      1,
      httpResponse(403),
      httpResponse(200, connection('confluencePageContributors', [{}, person])),
    );
    const result = await adapter.findRelated({ cloudId: 'cloud', pageId: '77', projectIds: [] });
    expect(result.items).toEqual([{ id: 'ari:u1', kind: 'person', title: 'Asha Rao' }]);
    expect(result.warnings).toEqual([WARNINGS.twgIncomplete]);
  });

  it('treats a null connection without errors as an empty result, not incomplete', async () => {
    const { adapter } = setup(1, httpResponse(200, { data: { jiraSpaceWorkItems: null } }));
    const result = await adapter.findRelated({ cloudId: 'cloud', projectIds: ['1'] });
    expect(result).toEqual({ items: [], warnings: [] });
  });

  it('flags incomplete when data is null or malformed', async () => {
    const { adapter } = setup(1, httpResponse(200, { data: null, errors: [{}] }));
    const result = await adapter.findRelated({ cloudId: 'cloud', projectIds: ['1'] });
    expect(result).toEqual({ items: [], warnings: [WARNINGS.twgIncomplete] });
  });
});
