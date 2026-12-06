import { describe, expect, it } from 'vitest';
import { DEFAULTS } from '../../config/constants';
import { ERROR_CODES } from '../../config/keys';
import { createLogger } from '../../observability/logger';
import { httpResponse, noSleep, queuedSender } from '../../testing/fakes/http';
import {
  JIRA_BLOCKED_ISSUE,
  JIRA_DONE_ISSUE,
  JIRA_DONE_UNRESOLVED_ISSUE,
  JIRA_UNBLOCKED_ISSUE,
  jiraPage,
} from '../../testing/fixtures/jira';
import { createJiraAdapter, type JiraSearchBody } from './jiraAdapter';

const logger = createLogger('error', 'test', () => undefined);
const epic = { type: 'epic', value: 'PROJ-1' } as const;

function setup(...queue: Parameters<typeof queuedSender<[JiraSearchBody]>>) {
  const sender = queuedSender<[JiraSearchBody]>(...queue);
  const adapter = createJiraAdapter({
    send: sender.send,
    config: DEFAULTS,
    logger,
    sleep: noSleep,
  });
  return { adapter, calls: sender.calls };
}

describe('createJiraAdapter', () => {
  it('maps issues, requests minimal fields and sends the built JQL', async () => {
    const { adapter, calls } = setup(
      httpResponse(200, jiraPage([JIRA_DONE_ISSUE, JIRA_BLOCKED_ISSUE, JIRA_UNBLOCKED_ISSUE])),
    );
    const result = await adapter.searchLinkedIssues(epic, 5);
    expect(result).toMatchObject({ truncated: false, pages: 1 });
    expect(result.issues).toEqual([
      {
        key: 'PROJ-1',
        summary: 'Recruit volunteer reading coaches',
        isDone: true,
        isBlocked: false,
        storyPoints: 5,
        dueDate: '2026-03-01',
        resolvedAt: '2026-02-20T09:30:00.000+0000',
      },
      { key: 'PROJ-2', summary: 'Train coaches', isDone: false, isBlocked: true },
      { key: 'PROJ-3', summary: 'Order books', isDone: false, isBlocked: false },
    ]);
    expect(calls[0]?.[0]).toEqual({
      jql: 'parent = "PROJ-1"',
      fields: [
        'summary',
        'status',
        'duedate',
        'resolutiondate',
        'statuscategorychangedate',
        'issuelinks',
        'customfield_10016',
      ],
      maxResults: DEFAULTS.jiraPageSize,
    });
  });

  it('treats a Done status category without resolution as done, dated by the category change', async () => {
    const { adapter } = setup(httpResponse(200, jiraPage([JIRA_DONE_UNRESOLVED_ISSUE])));
    const { issues } = await adapter.searchLinkedIssues(epic, 5);
    expect(issues[0]).toMatchObject({ isDone: true, resolvedAt: '2026-04-02T10:00:00.000+0000' });
  });

  it('follows nextPageToken across pages', async () => {
    const { adapter, calls } = setup(
      httpResponse(200, jiraPage([JIRA_DONE_ISSUE], 'tok-2')),
      httpResponse(200, jiraPage([JIRA_UNBLOCKED_ISSUE])),
    );
    const result = await adapter.searchLinkedIssues(epic, 5);
    expect(result.issues.map((issue) => issue.key)).toEqual(['PROJ-1', 'PROJ-3']);
    expect(result).toMatchObject({ truncated: false, pages: 2 });
    expect(calls[1]?.[0].nextPageToken).toBe('tok-2');
  });

  it('stops at the page cap and reports truncated', async () => {
    const { adapter, calls } = setup(
      httpResponse(200, jiraPage([JIRA_DONE_ISSUE], 'tok-2')),
      httpResponse(200, jiraPage([JIRA_UNBLOCKED_ISSUE], 'tok-3')),
    );
    const result = await adapter.searchLinkedIssues(epic, 2);
    expect(result).toMatchObject({ truncated: true, pages: 2 });
    expect(calls).toHaveLength(2);
  });

  it('rejects an unexpected response shape', async () => {
    const { adapter } = setup(httpResponse(200, { issues: [{ key: 'PROJ-1' }] }));
    await expect(adapter.searchLinkedIssues(epic, 5)).rejects.toMatchObject({
      code: ERROR_CODES.upstreamFailed,
    });
  });

  it('rejects a bad link before any request', async () => {
    const { adapter, calls } = setup();
    await expect(
      adapter.searchLinkedIssues({ type: 'issue', value: 'nope' }, 5),
    ).rejects.toMatchObject({ code: ERROR_CODES.validationFailed });
    expect(calls).toHaveLength(0);
  });
});
