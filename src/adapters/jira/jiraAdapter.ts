import { z } from 'zod';
import { JIRA } from '../../config/constants';
import type { Config } from '../../config/env';
import { AppError } from '../../config/errors';
import { ERROR_CODES } from '../../config/keys';
import { ERROR_MESSAGES } from '../../config/messages';
import type { JiraIssue, JiraPort, Logger } from '../../services/ports';
import { sendWithRetry, type HttpResponse, type Sleep } from '../http';
import { buildJql } from './jql';

export type JiraSearchBody = {
  jql: string;
  fields: string[];
  maxResults: number;
  nextPageToken?: string;
};

type Deps = {
  /** POSTs to /rest/api/3/search/jql as the current user. */
  send: (body: JiraSearchBody) => Promise<HttpResponse>;
  config: Pick<Config, 'jiraPageSize' | 'jiraStoryPointsField'>;
  logger: Logger;
  sleep: Sleep;
};

const categorySchema = z.object({ statusCategory: z.object({ key: z.string() }) });

const issueSchema = z.object({
  key: z.string(),
  fields: z
    .object({
      summary: z.string().optional(),
      status: categorySchema,
      duedate: z.string().nullish(),
      resolutiondate: z.string().nullish(),
      statuscategorychangedate: z.string().nullish(),
      issuelinks: z
        .array(
          z.object({
            type: z.object({ inward: z.string() }),
            inwardIssue: z.object({ fields: z.object({ status: categorySchema }) }).optional(),
          }),
        )
        .optional(),
    })
    .catchall(z.unknown()),
});

const responseSchema = z.object({
  issues: z.array(issueSchema),
  nextPageToken: z.string().nullish(),
});

const isDone = (status: z.infer<typeof categorySchema>): boolean =>
  status.statusCategory.key === JIRA.doneCategory;

function toIssue(raw: z.infer<typeof issueSchema>, pointsField: string): JiraIssue {
  const { fields } = raw;
  const points = z.number().safeParse(fields[pointsField]);
  const blocked = (fields.issuelinks ?? []).some(
    (link) =>
      link.type.inward === JIRA.blockedByInward &&
      link.inwardIssue !== undefined &&
      !isDone(link.inwardIssue.fields.status),
  );
  // Workflows may set no resolution, so a Done issue falls back to when its category changed.
  const doneAt = fields.resolutiondate ?? fields.statuscategorychangedate;
  return {
    key: raw.key,
    summary: fields.summary ?? '',
    isDone: isDone(fields.status),
    isBlocked: blocked,
    ...(points.success ? { storyPoints: points.data } : {}),
    ...(fields.duedate ? { dueDate: fields.duedate } : {}),
    ...(doneAt ? { resolvedAt: doneAt } : {}),
  };
}

async function parsePage(response: HttpResponse): Promise<z.infer<typeof responseSchema>> {
  const parsed = responseSchema.safeParse(await response.json());
  if (parsed.success) return parsed.data;
  throw new AppError(ERROR_CODES.upstreamFailed, ERROR_MESSAGES[ERROR_CODES.upstreamFailed], {
    cause: parsed.error,
  });
}

/** Jira implementation of JiraPort: bounded JQL, token pagination, minimal fields, retry on 429. */
export function createJiraAdapter({ send, config, logger, sleep }: Deps): JiraPort {
  const fields = [...Object.values(JIRA.fields), config.jiraStoryPointsField];
  return {
    async searchLinkedIssues(link, maxPages) {
      const jql = buildJql(link);
      const issues: JiraIssue[] = [];
      let pages = 0;
      let nextPageToken: string | undefined;
      do {
        const body: JiraSearchBody = {
          jql,
          fields,
          maxResults: config.jiraPageSize,
          ...(nextPageToken ? { nextPageToken } : {}),
        };
        const response = await sendWithRetry(() => send(body), {
          sleep,
          logger,
          event: 'jira.search',
        });
        const page = await parsePage(response);
        pages += 1;
        issues.push(...page.issues.map((issue) => toIssue(issue, config.jiraStoryPointsField)));
        nextPageToken = page.nextPageToken ?? undefined;
        logger.debug('jira.search.page', { pages, count: page.issues.length });
      } while (nextPageToken && pages < maxPages);
      return { issues, truncated: nextPageToken !== undefined, pages };
    },
  };
}
