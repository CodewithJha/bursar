import { NO_REPORT_DUE, SCHEMA_VERSION } from '../../config/constants';
import type { Grant, Link, Obligation, ReportRun } from '../../contracts';

export const STAMP = '2026-01-15T10:00:00.000Z';

/** Fictional NGO "Riverside Literacy Trust"; ids are fixed so tests are deterministic. */
export const IDS = {
  grant: '3f2b8c1e-5a4d-4e7b-9c3a-1d2e3f4a5b6c',
  grant2: '7d1e9a52-0c3b-4f68-a2d4-5b6c7d8e9f01',
  obligation: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d',
  obligation2: 'c4d5e6f7-1a2b-4c3d-9e8f-0a1b2c3d4e5f',
  link: '0b1c2d3e-4f5a-4b6c-8d7e-9f0a1b2c3d4e',
  link2: '5e6f7a8b-9c0d-4e1f-a2b3-c4d5e6f7a8b9',
  reportRun: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
} as const;

export function makeGrant(overrides: Partial<Grant> = {}): Grant {
  return {
    grantId: IDS.grant,
    status: 'active',
    nextReportDue: NO_REPORT_DUE,
    schemaVersion: SCHEMA_VERSION,
    payload: {
      funder: 'Riverside Foundation',
      title: 'Reading Together 2026',
      amountMinor: 5_000_000,
      currency: 'GBP',
      periodStart: '2026-01-01',
      periodEnd: '2026-12-31',
      createdAt: STAMP,
      updatedAt: STAMP,
    },
    ...overrides,
  };
}

export function makeObligation(overrides: Partial<Obligation> = {}): Obligation {
  return {
    obligationId: IDS.obligation,
    grantId: IDS.grant,
    kind: 'deliverable',
    createdAt: STAMP,
    schemaVersion: SCHEMA_VERSION,
    payload: { title: 'Train 40 volunteer reading coaches', target: 40, unit: 'coaches' },
    ...overrides,
  };
}

export function makeLink(overrides: Partial<Link> = {}): Link {
  return {
    linkId: IDS.link,
    grantId: IDS.grant,
    obligationId: IDS.obligation,
    createdAt: STAMP,
    schemaVersion: SCHEMA_VERSION,
    payload: { type: 'epic', value: 'RLT-1' },
    ...overrides,
  };
}

export function makeReportRun(overrides: Partial<ReportRun> = {}): ReportRun {
  return {
    reportRunId: IDS.reportRun,
    grantId: IDS.grant,
    createdAt: STAMP,
    schemaVersion: SCHEMA_VERSION,
    payload: {
      periodStart: '2026-01-01',
      periodEnd: '2026-06-30',
      status: 'published',
      citationCount: 4,
      gapsCount: 1,
    },
    ...overrides,
  };
}
