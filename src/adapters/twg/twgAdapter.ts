import { z } from 'zod';
import { TWG_PAGE_SIZE } from '../../config/constants';
import type { Config } from '../../config/env';
import { WARNINGS } from '../../config/messages';
import type { GraphPort, Logger, RelatedItem } from '../../services/ports';
import { sendWithRetry, type HttpResponse, type Sleep } from '../http';
import { TWG_QUERIES } from './queries';

type Deps = {
  send: (query: string, variables: Record<string, unknown>) => Promise<HttpResponse>;
  config: Pick<Config, 'twgMaxPages'>;
  logger: Logger;
  sleep: Sleep;
};

type Query = (typeof TWG_QUERIES)[keyof typeof TWG_QUERIES];
type Collected = { items: RelatedItem[]; incomplete: boolean };

const responseSchema = z.object({
  data: z.record(z.string(), z.unknown()).nullish(),
  errors: z.array(z.unknown()).nullish(),
});

const connectionSchema = z.object({
  edges: z.array(z.object({ node: z.unknown() })).nullish(),
  pageInfo: z.object({ hasNextPage: z.boolean(), endCursor: z.string().nullish() }),
});

const pageNode = z.object({ id: z.string(), title: z.string(), webUrl: z.string() });
const userNode = z.object({ id: z.string(), name: z.string() });
const issueNode = z.object({
  id: z.string(),
  key: z.string(),
  summary: z.string(),
  webUrl: z.string(),
});

const pageAri = (cloudId: string, pageId: string): string =>
  `ari:cloud:confluence:${cloudId}:page/${pageId}`;
const projectAri = (cloudId: string, projectId: string): string =>
  `ari:cloud:jira:${cloudId}:project/${projectId}`;

/** Maps one node to an item; nodes of an unexpected shape (other union members) yield undefined. */
const mappers: Record<keyof typeof TWG_QUERIES, (node: unknown) => RelatedItem | undefined> = {
  linkedPages: (node) => {
    const parsed = pageNode.safeParse(node);
    return parsed.success
      ? { id: parsed.data.id, kind: 'page', title: parsed.data.title, url: parsed.data.webUrl }
      : undefined;
  },
  contributors: (node) => {
    const parsed = userNode.safeParse(node);
    return parsed.success
      ? { id: parsed.data.id, kind: 'person', title: parsed.data.name }
      : undefined;
  },
  spaceWorkItems: (node) => {
    const parsed = issueNode.safeParse(node);
    return parsed.success
      ? {
          id: parsed.data.id,
          kind: 'issue',
          title: `${parsed.data.key} ${parsed.data.summary}`,
          url: parsed.data.webUrl,
        }
      : undefined;
  },
};

/**
 * Teamwork Graph implementation of GraphPort. Each curated query is paged up to twgMaxPages;
 * a failed request, an `errors` array (even beside data) or a page cap makes only that query
 * incomplete, and the others still return.
 */
export function createTwgAdapter({ send, config, logger, sleep }: Deps): GraphPort {
  // TEMPORARY debug (chore(debug)): remove once the incomplete flag is explained.
  const debug = (name: string, reason: string, extra: Record<string, unknown>): void => {
    logger.info('twg.debug', { query: name, reason, ...extra });
  };
  const messagesOf = (errors: unknown[] | null | undefined): string[] =>
    (errors ?? []).map((e) =>
      e && typeof e === 'object' && 'message' in e ? String(e.message) : 'n/a',
    );

  async function collect(
    name: keyof typeof TWG_QUERIES,
    query: Query,
    variables: Record<string, unknown>,
  ): Promise<Collected> {
    const items: RelatedItem[] = [];
    let after: string | undefined;
    try {
      for (let page = 0; page < config.twgMaxPages; page += 1) {
        const response = await sendWithRetry(
          () => send(query.document, { ...variables, first: TWG_PAGE_SIZE, after }),
          { sleep, logger, event: `twg.${name}` },
        );
        const body = responseSchema.parse(await response.json());
        const field = body.data?.[query.field];
        if ((field === null || field === undefined) && !body.errors?.length)
          return { items, incomplete: false };
        const connection = connectionSchema.safeParse(field);
        if (!connection.success) {
          debug(name, 'connection_parse_failed', {
            dataKeys: Object.keys(body.data ?? {}),
            expectedField: query.field,
            fieldType: field === null ? 'null' : typeof field,
            zodPaths: connection.error.issues.map((i) => i.path.join('.')),
            errorMessages: messagesOf(body.errors),
          });
          return { items, incomplete: true };
        }
        items.push(
          ...(connection.data.edges ?? []).flatMap(({ node }) => mappers[name](node) ?? []),
        );
        if (body.errors?.length) {
          debug(name, 'errors_array', { errorMessages: messagesOf(body.errors) });
          logger.warn(`twg.${name}.errors`, { count: body.errors.length });
          return { items, incomplete: true };
        }
        const { hasNextPage, endCursor } = connection.data.pageInfo;
        if (!hasNextPage || !endCursor) return { items, incomplete: false };
        after = endCursor;
      }
      debug(name, 'page_cap_reached', { maxPages: config.twgMaxPages });
      return { items, incomplete: true };
    } catch (error) {
      debug(name, 'exception', { error: error instanceof Error ? error.message : 'unknown' });
      logger.warn(`twg.${name}.failed`, { error: error instanceof Error ? error.name : 'unknown' });
      return { items, incomplete: true };
    }
  }

  return {
    async findRelated({ cloudId, pageId, projectIds }) {
      const runs: Promise<Collected>[] = [];
      if (pageId) {
        const id = pageAri(cloudId, pageId);
        runs.push(
          collect('linkedPages', TWG_QUERIES.linkedPages, { id }),
          collect('contributors', TWG_QUERIES.contributors, { id }),
        );
      }
      for (const projectId of projectIds) {
        const spaceAri = projectAri(cloudId, projectId);
        runs.push(collect('spaceWorkItems', TWG_QUERIES.spaceWorkItems, { spaceAri }));
      }
      const results = await Promise.all(runs);
      const items = results.flatMap((result) => result.items);
      const incomplete = results.some((result) => result.incomplete);
      logger.debug('twg.related', { items: items.length, incomplete });
      return { items, warnings: incomplete ? [WARNINGS.twgIncomplete] : [] };
    },
  };
}
