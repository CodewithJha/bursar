import { HEALTH_REASONS, type HEALTH_STATUSES } from '../config/constants';
import type { Progress } from './progress';
import { daysBetween } from './schedule';
import type { IsoDate, WorkItem } from './types';

export type HealthStatus = (typeof HEALTH_STATUSES)[number];
export type HealthReasonCode = (typeof HEALTH_REASONS)[keyof typeof HEALTH_REASONS];

export interface HealthReason {
  code: HealthReasonCode;
  /** Days, a count or a ratio gap, depending on the code. */
  value?: number;
}

export interface Health {
  status: HealthStatus;
  reasons: HealthReason[];
}

export interface HealthInput {
  progress: Progress;
  /** Share of the period elapsed, 0..1. */
  elapsed: number;
  work: readonly WorkItem[];
  dueDate: IsoDate;
  today: IsoDate;
  daysToNextReport: number | null;
}

export interface HealthThresholds {
  atRiskGap: number;
  reportLeadDays: number;
}

const reason = (code: HealthReasonCode, value?: number): HealthReason =>
  value === undefined ? { code } : { code, value };

function riskReasons(input: HealthInput, thresholds: HealthThresholds): HealthReason[] {
  const gap = input.elapsed - input.progress.ratio;
  const open = input.work.filter((item) => !item.done);
  const blocked = open.filter((item) => item.blocked).length;
  const late = open.filter((item) => item.overdue).length;
  const { daysToNextReport } = input;
  const reportSoon =
    daysToNextReport !== null && daysToNextReport <= thresholds.reportLeadDays && gap > 0;
  return [
    gap > thresholds.atRiskGap ? reason(HEALTH_REASONS.behindSchedule, gap) : null,
    blocked > 0 ? reason(HEALTH_REASONS.blockedWork, blocked) : null,
    late > 0 ? reason(HEALTH_REASONS.overdueWork, late) : null,
    reportSoon ? reason(HEALTH_REASONS.reportDueSoon, daysToNextReport) : null,
  ].filter((entry) => entry !== null);
}

const pastDue = (input: HealthInput): Health => ({
  status: 'overdue',
  reasons: [reason(HEALTH_REASONS.pastDue, daysBetween(input.dueDate, input.today))],
});

export function computeHealth(input: HealthInput, thresholds: HealthThresholds): Health {
  if (input.progress.unlinked) {
    if (input.today > input.dueDate) return pastDue(input);
    return { status: 'unlinked', reasons: [reason(HEALTH_REASONS.noLinkedWork)] };
  }
  if (input.progress.ratio >= 1) {
    return { status: 'complete', reasons: [reason(HEALTH_REASONS.allWorkDone)] };
  }
  if (input.today > input.dueDate) return pastDue(input);
  const risks = riskReasons(input, thresholds);
  if (risks.length > 0) return { status: 'at_risk', reasons: risks };
  return {
    status: 'on_track',
    reasons: [reason(HEALTH_REASONS.onSchedule, input.elapsed - input.progress.ratio)],
  };
}
