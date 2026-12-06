import { describe, expect, it } from 'vitest';
import { DEFAULTS } from '../config/constants';
import { makeWork } from '../testing/fixtures/work';
import { computeHealth, type HealthInput, type HealthThresholds } from './health';
import type { Progress } from './progress';

const progress = (ratio: number, unlinked = false): Progress => ({
  unlinked,
  mode: 'count',
  done: ratio * 10,
  total: unlinked ? 0 : 10,
  ratio,
});

const base: HealthInput = {
  progress: progress(0.5),
  elapsed: 0.5,
  work: [],
  dueDate: '2026-12-31',
  today: '2026-06-30',
  daysToNextReport: null,
};
const thresholds: HealthThresholds = DEFAULTS;
const quarterGap: HealthThresholds = { atRiskGap: 0.25, reportLeadDays: 14 };

describe('computeHealth', () => {
  const cases: [string, Partial<HealthInput>, HealthThresholds, string, string[]][] = [
    ['no linked work', { progress: progress(0, true) }, thresholds, 'unlinked', ['no_linked_work']],
    [
      'no linked work and past due',
      { progress: progress(0, true), today: '2027-01-01' },
      thresholds,
      'overdue',
      ['past_due'],
    ],
    [
      'no linked work, due today',
      { progress: progress(0, true), today: '2026-12-31' },
      thresholds,
      'unlinked',
      ['no_linked_work'],
    ],
    ['all done', { progress: progress(1) }, thresholds, 'complete', ['all_work_done']],
    [
      'all done beats past due',
      { progress: progress(1), today: '2027-02-01' },
      thresholds,
      'complete',
      ['all_work_done'],
    ],
    ['past due and unfinished', { today: '2027-01-01' }, thresholds, 'overdue', ['past_due']],
    [
      'past due beats a blocked issue',
      { today: '2027-01-01', work: [makeWork({ blocked: true })] },
      thresholds,
      'overdue',
      ['past_due'],
    ],
    [
      'due today is not yet overdue',
      { today: '2026-12-31', elapsed: 0.5 },
      thresholds,
      'on_track',
      ['on_schedule'],
    ],
    ['gap exactly at the threshold', { elapsed: 0.75 }, quarterGap, 'on_track', ['on_schedule']],
    ['gap just over the threshold', { elapsed: 0.76 }, quarterGap, 'at_risk', ['behind_schedule']],
    ['ahead of schedule', { elapsed: 0.1 }, thresholds, 'on_track', ['on_schedule']],
    [
      'open blocked issue',
      { work: [makeWork({ blocked: true })] },
      thresholds,
      'at_risk',
      ['blocked_work'],
    ],
    [
      'done blocked issue is ignored',
      { work: [makeWork({ blocked: true, done: true })] },
      thresholds,
      'on_track',
      ['on_schedule'],
    ],
    [
      'open overdue issue',
      { work: [makeWork({ overdue: true })] },
      thresholds,
      'at_risk',
      ['overdue_work'],
    ],
    [
      'report at the lead boundary with a gap',
      { elapsed: 0.6, daysToNextReport: 14 },
      thresholds,
      'at_risk',
      ['report_due_soon'],
    ],
    [
      'report one day past the lead',
      { elapsed: 0.6, daysToNextReport: 15 },
      thresholds,
      'on_track',
      ['on_schedule'],
    ],
    [
      'report soon but no gap',
      { elapsed: 0.5, daysToNextReport: 3 },
      thresholds,
      'on_track',
      ['on_schedule'],
    ],
    [
      'report soon but ahead',
      { elapsed: 0.2, daysToNextReport: 3 },
      thresholds,
      'on_track',
      ['on_schedule'],
    ],
    [
      'no report scheduled',
      { elapsed: 0.6, daysToNextReport: null },
      thresholds,
      'on_track',
      ['on_schedule'],
    ],
    [
      'every risk at once',
      { elapsed: 0.9, daysToNextReport: 2, work: [makeWork({ blocked: true, overdue: true })] },
      thresholds,
      'at_risk',
      ['behind_schedule', 'blocked_work', 'overdue_work', 'report_due_soon'],
    ],
  ];

  it.each(cases)('%s', (_name, overrides, limits, status, codes) => {
    const health = computeHealth({ ...base, ...overrides }, limits);
    expect(health.status).toBe(status);
    expect(health.reasons.map((entry) => entry.code)).toEqual(codes);
  });

  it('carries values for explainable reasons', () => {
    const input = {
      ...base,
      elapsed: 0.75,
      daysToNextReport: 5,
      work: [makeWork({ blocked: true }), makeWork({ key: 'PROJ-2', blocked: true })],
    };
    expect(computeHealth(input, { atRiskGap: 0.2, reportLeadDays: 14 }).reasons).toEqual([
      { code: 'behind_schedule', value: 0.25 },
      { code: 'blocked_work', value: 2 },
      { code: 'report_due_soon', value: 5 },
    ]);
    expect(computeHealth({ ...base, today: '2027-01-03' }, thresholds).reasons).toEqual([
      { code: 'past_due', value: 3 },
    ]);
  });

  it('always returns at least one reason and is deterministic', () => {
    const input = { ...base, elapsed: 0.9 };
    expect(computeHealth(input, thresholds)).toEqual(computeHealth(input, thresholds));
    for (const [, overrides, limits] of cases) {
      expect(computeHealth({ ...base, ...overrides }, limits).reasons.length).toBeGreaterThan(0);
    }
  });
});
