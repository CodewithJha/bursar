import type { PROGRESS_MODES } from '../config/constants';
import type { WorkItem } from './types';

export type ProgressMode = (typeof PROGRESS_MODES)[number];

export interface Progress {
  unlinked: boolean;
  /** The mode actually used; 'points' falls back to 'count' when any issue lacks points. */
  mode: ProgressMode;
  done: number;
  total: number;
  ratio: number;
}

const sum = (items: readonly WorkItem[], weight: (item: WorkItem) => number): number =>
  items.reduce((acc, item) => acc + weight(item), 0);

export function computeProgress(work: readonly WorkItem[], mode: ProgressMode = 'count'): Progress {
  if (work.length === 0) return { unlinked: true, mode: 'count', done: 0, total: 0, ratio: 0 };
  const points = (item: WorkItem): number => item.points ?? 0;
  const usePoints =
    mode === 'points' && work.every((item) => item.points !== undefined) && sum(work, points) > 0;
  const weight = usePoints ? points : (): number => 1;
  const total = sum(work, weight);
  const done = sum(
    work.filter((item) => item.done),
    weight,
  );
  return {
    unlinked: false,
    mode: usePoints ? 'points' : 'count',
    done,
    total,
    ratio: done / total,
  };
}
