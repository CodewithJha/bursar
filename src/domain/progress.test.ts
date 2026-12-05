import { describe, expect, it } from 'vitest';
import { doneWork, makeWork } from '../testing/fixtures/work';
import { computeProgress, type ProgressMode } from './progress';
import type { WorkItem } from './types';

const open = (key: string, points?: number): WorkItem =>
  makeWork({ key, ...(points === undefined ? {} : { points }) });

describe('computeProgress', () => {
  const cases: [string, WorkItem[], ProgressMode, object][] = [
    [
      'no work is unlinked',
      [],
      'count',
      { unlinked: true, mode: 'count', done: 0, total: 0, ratio: 0 },
    ],
    ['no work in points mode is unlinked', [], 'points', { unlinked: true, total: 0, ratio: 0 }],
    [
      'all done',
      [doneWork('A-1', '2026-02-01'), doneWork('A-2', '2026-02-02')],
      'count',
      { unlinked: false, done: 2, total: 2, ratio: 1 },
    ],
    ['none done', [open('A-1'), open('A-2')], 'count', { done: 0, total: 2, ratio: 0 }],
    [
      'mixed',
      [doneWork('A-1', '2026-02-01'), open('A-2'), open('A-3'), open('A-4')],
      'count',
      { done: 1, total: 4, ratio: 0.25 },
    ],
    [
      'count mode ignores points',
      [doneWork('A-1', '2026-02-01', 1), open('A-2', 7)],
      'count',
      { mode: 'count', ratio: 0.5 },
    ],
    [
      'points mode weights by points',
      [doneWork('A-1', '2026-02-01', 3), open('A-2', 5)],
      'points',
      { mode: 'points', done: 3, total: 8, ratio: 0.375 },
    ],
    [
      'points mode falls back when one issue has no points',
      [doneWork('A-1', '2026-02-01', 3), open('A-2')],
      'points',
      { mode: 'count', done: 1, total: 2 },
    ],
    [
      'points mode falls back when points total zero',
      [doneWork('A-1', '2026-02-01', 0), open('A-2', 0)],
      'points',
      { mode: 'count', ratio: 0.5 },
    ],
  ];

  it.each(cases)('%s', (_name, work, mode, expected) => {
    expect(computeProgress(work, mode)).toMatchObject(expected);
  });

  it('defaults to count mode', () => {
    expect(computeProgress([open('A-1', 5)]).mode).toBe('count');
  });

  it('is deterministic and does not mutate input', () => {
    const work = [doneWork('A-1', '2026-02-01', 2), open('A-2', 2)];
    const snapshot = structuredClone(work);
    expect(computeProgress(work, 'points')).toEqual(computeProgress(work, 'points'));
    expect(work).toEqual(snapshot);
  });
});
