import type { WorkItem } from '../../domain/types';

/** Fictional Jira issues. */
export function makeWork(overrides: Partial<WorkItem> = {}): WorkItem {
  return {
    key: 'PROJ-1',
    summary: 'Recruit volunteer reading coaches',
    done: false,
    blocked: false,
    overdue: false,
    ...overrides,
  };
}

export const doneWork = (key: string, completedOn: string, points?: number): WorkItem =>
  makeWork({ key, done: true, completedOn, ...(points === undefined ? {} : { points }) });
