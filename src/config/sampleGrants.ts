import type { GRANT_STATUSES, OBLIGATION_KINDS } from './constants';

type SampleObligation = {
  kind: (typeof OBLIGATION_KINDS)[number];
  title: string;
  /** Days from today; negative is in the past. */
  dueInDays: number;
  target?: number;
  unit?: string;
};

type SampleGrant = {
  status: (typeof GRANT_STATUSES)[number];
  funder: string;
  title: string;
  amountMinor: number;
  currency: string;
  startInDays: number;
  endInDays: number;
  obligations: readonly SampleObligation[];
};

/** Fictional funders and programmes for the "Load sample grants" action; dates are relative to the day it runs. */
export const SAMPLE_GRANTS: readonly SampleGrant[] = [
  {
    status: 'active',
    funder: 'Northwind Learning Trust',
    title: 'Neighbourhood Reading Coaches',
    amountMinor: 4_800_000,
    currency: 'GBP',
    startInDays: -120,
    endInDays: 245,
    obligations: [
      {
        kind: 'deliverable',
        title: 'Train volunteer reading coaches',
        dueInDays: 60,
        target: 40,
        unit: 'coaches',
      },
      {
        kind: 'indicator',
        title: 'Weekly reading sessions held',
        dueInDays: 120,
        target: 300,
        unit: 'sessions',
      },
      { kind: 'report', title: 'Interim progress report', dueInDays: 30 },
    ],
  },
  {
    status: 'active',
    funder: 'Larkspur Community Fund',
    title: 'Evening Study Hubs',
    amountMinor: 2_500_000,
    currency: 'GBP',
    startInDays: -300,
    endInDays: 65,
    obligations: [
      {
        kind: 'deliverable',
        title: 'Open three study hubs',
        dueInDays: -45,
        target: 3,
        unit: 'hubs',
      },
      { kind: 'report', title: 'Mid-year report', dueInDays: -20 },
      {
        kind: 'indicator',
        title: 'Students attending each month',
        dueInDays: 20,
        target: 120,
        unit: 'students',
      },
    ],
  },
  {
    status: 'draft',
    funder: 'Harbourlight Foundation',
    title: 'Community Garden Kitchens',
    amountMinor: 1_800_000,
    currency: 'GBP',
    startInDays: 30,
    endInDays: 395,
    obligations: [
      {
        kind: 'deliverable',
        title: 'Build two shared kitchens',
        dueInDays: 180,
        target: 2,
        unit: 'kitchens',
      },
      { kind: 'report', title: 'First-year report', dueInDays: 210 },
    ],
  },
  {
    status: 'closed',
    funder: 'Tidewater Giving Circle',
    title: 'Winter Warm Rooms',
    amountMinor: 900_000,
    currency: 'GBP',
    startInDays: -730,
    endInDays: -365,
    obligations: [
      {
        kind: 'deliverable',
        title: 'Run warm rooms through winter',
        dueInDays: -400,
        target: 12,
        unit: 'weeks',
      },
      { kind: 'report', title: 'Final report', dueInDays: -380 },
    ],
  },
];

/** Stable v4-shaped ids so a second load finds the records it already made; indexes are single digits. */
export const sampleId = (grant: number, obligation = 0): string =>
  `5a3b1e00-0000-4000-8000-000000000${String(grant)}0${String(obligation)}`;
