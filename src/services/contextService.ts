import { ISSUE_KEY_PATTERN, MAX_RELATED_PROJECTS } from '../config/constants';
import type { Config } from '../config/env';
import { WARNINGS } from '../config/messages';
import type { RelatedContext } from '../contracts';
import type { GraphPort, Logger, ProjectPort, StoragePort } from './ports';
import { loadLinks, loadObligations, requireGrant } from './shared';

type Deps = {
  storage: StoragePort;
  graph: GraphPort;
  projects: ProjectPort;
  config: Pick<Config, 'featureTwg'>;
  logger: Logger;
};

export type ContextService = {
  /** Items related to a grant's award letter and Jira projects; a partial result carries warnings. */
  findRelated(grantId: string, cloudId: string): Promise<RelatedContext & { warnings: string[] }>;
};

const projectKeyOf = (issueKey: string): string => issueKey.slice(0, issueKey.lastIndexOf('-'));

export function createContextService({
  storage,
  graph,
  projects,
  config,
  logger,
}: Deps): ContextService {
  async function linkedProjectKeys(grantId: string): Promise<string[]> {
    const obligations = await loadObligations(storage, grantId);
    const linkSets = await Promise.all(obligations.map((o) => loadLinks(storage, o.obligationId)));
    const keys = linkSets
      .flat()
      .map((link) => link.payload)
      .filter((link) => link.type !== 'jql' && ISSUE_KEY_PATTERN.test(link.value))
      .map((link) => projectKeyOf(link.value));
    return [...new Set(keys)].slice(0, MAX_RELATED_PROJECTS);
  }

  return {
    async findRelated(grantId, cloudId) {
      const grant = await requireGrant(storage, grantId);
      if (!config.featureTwg) return { items: [], warnings: [] };
      const lookups = await Promise.allSettled(
        (await linkedProjectKeys(grantId)).map((key) => projects.getProjectId(key)),
      );
      const projectIds = lookups.flatMap((lookup) =>
        lookup.status === 'fulfilled' && lookup.value ? [lookup.value] : [],
      );
      lookups.forEach((lookup, index) => {
        if (lookup.status === 'rejected')
          logger.info('context.debug.lookup_rejected', {
            index,
            reason: lookup.reason instanceof Error ? lookup.reason.message : String(lookup.reason),
          });
      });
      const failedLookups = lookups.some((lookup) => lookup.status === 'rejected');
      const { sourcePageId } = grant.payload;
      const found = await graph.findRelated({
        cloudId,
        ...(sourcePageId ? { pageId: sourcePageId } : {}),
        projectIds,
      });
      logger.info('context.related', { grantId, items: found.items.length });
      return {
        items: found.items,
        warnings: [
          ...new Set([...found.warnings, ...(failedLookups ? [WARNINGS.twgIncomplete] : [])]),
        ],
      };
    },
  };
}
