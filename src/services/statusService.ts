import { EVIDENCE_KINDS } from '../config/constants';
import type { Config } from '../config/env';
import { ENTITIES } from '../config/keys';
import type { GrantHealth } from '../contracts';
import { computeHealth } from '../domain/health';
import { computeProgress } from '../domain/progress';
import { daysToNext, elapsedRatio } from '../domain/schedule';
import type { IsoDate, WorkItem } from '../domain/types';
import type { ClockPort, JiraPort, StoragePort } from './ports';
import { loadLinks, loadObligations, requireGrant, todayOf } from './shared';
import { createWorkLoader } from './workLoader';

type Deps = {
  storage: StoragePort;
  jira: JiraPort;
  clock: ClockPort;
  config: Pick<Config, 'atRiskGap' | 'reportLeadDays' | 'jiraMaxPages' | 'progressByPoints'>;
};

/** Also saves the overall health on the grant, which is what the list shows. */
export type StatusService = { getGrantStatus(grantId: string): Promise<GrantHealth> };

type Assessment = Pick<GrantHealth, 'progress' | 'health'>;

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
