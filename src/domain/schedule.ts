import { MS_PER_DAY, NO_REPORT_DUE } from '../config/constants';
import type { IsoDate } from './types';

const toDay = (date: IsoDate): number => Date.parse(`${date}T00:00:00Z`) / MS_PER_DAY;

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export const daysBetween = (from: IsoDate, to: IsoDate): number => toDay(to) - toDay(from);

/** Days until the earliest report due today or later; null when none is scheduled. */
export function daysToNext(dueDates: readonly IsoDate[], today: IsoDate): number | null {
  const next = dueDates.filter((date) => date !== NO_REPORT_DUE && date >= today).sort()[0];
  return next === undefined ? null : daysBetween(today, next);
}

/** Share of the period elapsed at `today`, clamped to 0..1. */
export function elapsedRatio(start: IsoDate, due: IsoDate, today: IsoDate): number {
  const span = daysBetween(start, due);
  if (span <= 0) return today >= due ? 1 : 0;
  return Math.min(1, Math.max(0, daysBetween(start, today) / span));
}
