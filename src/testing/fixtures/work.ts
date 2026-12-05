import type { WorkItem } from '../../domain/types';

/** Fictional Riverside Literacy Trust issues. */
export function makeWork(overrides: Partial<WorkItem> = {}): WorkItem {
  return {
    key: 'RLT-1',
    summary: 'Recruit volunteer reading coaches',
    done: false,
    blocked: false,
    overdue: false,
    ...overrides,
  };
}

export const doneWork = (key: string, completedOn: string, points?: number): WorkItem =>
  makeWork({ key, done: true, completedOn, ...(points === undefined ? {} : { points }) });
