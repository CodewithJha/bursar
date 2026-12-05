/** Fictional Jira search/jql payloads for Riverside Literacy Trust. */
const status = (key: string): { statusCategory: { key: string } } => ({
  statusCategory: { key },
});

export const JIRA_DONE_ISSUE = {
  key: 'RLT-1',
  fields: {
    summary: 'Recruit volunteer reading coaches',
    status: status('done'),
    duedate: '2026-03-01',
    resolutiondate: '2026-02-20T09:30:00.000+0000',
    customfield_10016: 5,
    issuelinks: [],
  },
};

/** Status category Done but the workflow sets no resolution. */
export const JIRA_DONE_UNRESOLVED_ISSUE = {
  key: 'RLT-4',
  fields: {
    summary: 'Publish term report',
    status: status('done'),
    resolutiondate: null,
    statuscategorychangedate: '2026-04-02T10:00:00.000+0000',
    issuelinks: [],
  },
};

export const JIRA_BLOCKED_ISSUE = {
  key: 'RLT-2',
  fields: {
    summary: 'Train coaches',
    status: status('indeterminate'),
    customfield_10016: null,
    issuelinks: [
      {
        type: { inward: 'is blocked by' },
        inwardIssue: { fields: { status: status('indeterminate') } },
      },
      { type: { inward: 'relates to' }, inwardIssue: { fields: { status: status('new') } } },
    ],
  },
};

export const JIRA_UNBLOCKED_ISSUE = {
  key: 'RLT-3',
  fields: {
    summary: 'Order books',
    status: status('new'),
    issuelinks: [
      { type: { inward: 'is blocked by' }, inwardIssue: { fields: { status: status('done') } } },
    ],
  },
};

export const jiraPage = (
  issues: unknown[],
  nextPageToken?: string,
): { issues: unknown[]; nextPageToken?: string } => ({
  issues,
  ...(nextPageToken ? { nextPageToken } : {}),
});
