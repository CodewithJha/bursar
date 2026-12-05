import { EVIDENCE_KINDS, ISO_DATE_LENGTH } from '../config/constants';
import type { Config } from '../config/env';
import { AppError } from '../config/errors';
import { ENTITIES, ERROR_CODES } from '../config/keys';
import type { GrantHealth, Link } from '../contracts';
import { computeHealth } from '../domain/health';
import { computeProgress } from '../domain/progress';
import { daysToNext, elapsedRatio } from '../domain/schedule';
import type { IsoDate, WorkItem } from '../domain/types';
import type { ClockPort, JiraIssue, JiraPort, StoragePort } from './ports';
import { loadLinks, loadObligations, requireGrant, todayOf } from './shared';

type Deps = {
  storage: StoragePort;
  jira: JiraPort;
  clock: ClockPort;
  config: Pick<Config, 'atRiskGap' | 'reportLeadDays' | 'jiraMaxPages' | 'progressByPoints'>;
};

/** Also saves the overall health on the grant, which is what the list shows. */
export type StatusService = { getGrantStatus(grantId: string): Promise<GrantHealth> };

function toWorkItem(issue: JiraIssue, today: IsoDate): WorkItem {
  return {
    key: issue.key,
    summary: issue.summary,
    done: issue.isDone,
    blocked: issue.isBlocked,
    overdue: !issue.isDone && issue.dueDate !== undefined && issue.dueDate < today,
    ...(issue.storyPoints === undefined ? {} : { points: issue.storyPoints }),
    ...(issue.isDone && issue.resolvedAt
      ? { completedOn: issue.resolvedAt.slice(0, ISO_DATE_LENGTH) }
      : {}),
  };
}

type Assessment = Pick<GrantHealth, 'progress' | 'health'>;

/** Loads linked work under one page budget, so a grant with many links cannot fan out unbounded. */
function createWorkLoader(jira: JiraPort, maxPages: number, today: IsoDate) {
  let budget = maxPages;
  let truncated = false;
  let unavailable = 0;
  return {
    isTruncated: (): boolean => truncated,
    unavailableCount: (): number => unavailable,
    async load(links: Link[]): Promise<WorkItem[]> {
      const byKey = new Map<string, WorkItem>();
      for (const link of links) {
        if (budget <= 0) {
          truncated = true;
          break;
        }
        const result = await jira
          .searchLinkedIssues(link.payload, budget)
          .catch((error: unknown) => {
            if (error instanceof AppError && error.code === ERROR_CODES.upstreamFailed)
              return undefined;
            throw error;
          });
        if (!result) {
          unavailable += 1;
          continue;
        }
        budget -= result.pages;
        truncated ||= result.truncated;
        for (const issue of result.issues) byKey.set(issue.key, toWorkItem(issue, today));
      }
      return [...byKey.values()];
    },
  };
}

export function createStatusService({ storage, jira, clock, config }: Deps): StatusService {
  return {
    async getGrantStatus(grantId) {
      const grant = await requireGrant(storage, grantId);
      const today = todayOf(clock);
      const obligations = await loadObligations(storage, grantId);
      const tracked = obligations.filter((o) => EVIDENCE_KINDS.some((kind) => kind === o.kind));
      const linkSets = await Promise.all(tracked.map((o) => loadLinks(storage, o.obligationId)));
      const daysToNextReport = daysToNext(
        obligations.flatMap((o) => (o.kind === 'report' && o.dueDate ? [o.dueDate] : [])),
        today,
      );
      const assess = (work: WorkItem[], start: IsoDate, due: IsoDate): Assessment => {
        const progress = computeProgress(work, config.progressByPoints ? 'points' : 'count');
        const elapsed = elapsedRatio(start, due, today);
        const input = { progress, elapsed, work, dueDate: due, today, daysToNextReport };
        return { progress, health: computeHealth(input, config) };
      };

      const loader = createWorkLoader(jira, config.jiraMaxPages, today);
      const work: WorkItem[][] = [];
      for (const links of linkSets) work.push(await loader.load(links));
      const allWork = new Map(work.flat().map((item) => [item.key, item]));

      const { periodStart, periodEnd } = grant.payload;
      const overall = assess([...allWork.values()], periodStart, periodEnd);
      await storage.put(ENTITIES.grant, {
        ...grant,
        payload: {
          ...grant.payload,
          health: { ...overall.health, computedAt: clock.now().toISOString() },
        },
      });
      return {
        grantId,
        asOf: today,
        daysToNextReport,
        ...overall,
        obligations: tracked.map((obligation, index) => ({
          obligationId: obligation.obligationId,
          kind: obligation.kind,
          title: obligation.payload.title,
          ...assess(
            work[index] ?? [],
            obligation.payload.windowStart ?? periodStart,
            obligation.dueDate ?? obligation.payload.windowEnd ?? periodEnd,
          ),
        })),
        truncated: loader.isTruncated(),
        unavailableLinks: loader.unavailableCount(),
      };
    },
  };
}
