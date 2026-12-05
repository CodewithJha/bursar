import { ISO_DATE_LENGTH } from '../config/constants';
import { AppError } from '../config/errors';
import { ERROR_CODES } from '../config/keys';
import type { Link } from '../contracts';
import type { IsoDate, WorkItem } from '../domain/types';
import type { JiraIssue, JiraPort } from './ports';

export function toWorkItem(issue: JiraIssue, today: IsoDate): WorkItem {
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

/** Loads linked work under one page budget, so a grant with many links cannot fan out unbounded. */
export type WorkLoader = {
  isTruncated(): boolean;
  unavailableCount(): number;
  load(links: Link[]): Promise<WorkItem[]>;
};

export function createWorkLoader(jira: JiraPort, maxPages: number, today: IsoDate): WorkLoader {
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
