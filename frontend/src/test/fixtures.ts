import type { Grant, GrantDetail, GrantHealth } from '../../../src/contracts';

export const IDS = {
  grant: '3f2b8c1e-5a4d-4e7b-9c3a-1d2e3f4a5b6c',
  grant2: '1b4e28ba-2fa1-4d3b-a3f5-9e4d5c6b7a80',
  obligation: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d',
  link: 'c3d4e5f6-a7b8-4c9d-8e0f-1a2b3c4d5e6f',
} as const;

const stamp = '2026-01-15T10:00:00.000Z';

export const makeGrant = (patch: Partial<Grant> = {}): Grant => ({
  grantId: IDS.grant,
  status: 'active',
  nextReportDue: '2026-06-30',
  schemaVersion: 1,
  payload: {
    funder: 'Riverside Foundation',
    title: 'Reading Together 2026',
    amountMinor: 5_000_000,
    currency: 'GBP',
    periodStart: '2026-01-01',
    periodEnd: '2026-12-31',
    createdAt: stamp,
    updatedAt: stamp,
  },
  ...patch,
});

export const makeDetail = (): GrantDetail => ({
  grant: makeGrant(),
  obligations: [
    {
      obligationId: IDS.obligation,
      grantId: IDS.grant,
      kind: 'deliverable',
      dueDate: '2026-06-30',
      createdAt: stamp,
      schemaVersion: 1,
      payload: { title: 'Train 40 volunteer coaches' },
    },
  ],
  links: [
    {
      linkId: IDS.link,
      grantId: IDS.grant,
      obligationId: IDS.obligation,
      createdAt: stamp,
      schemaVersion: 1,
      payload: { type: 'epic', value: 'PROJ-1' },
    },
  ],
});

export const makeHealth = (patch: Partial<GrantHealth> = {}): GrantHealth => ({
  grantId: IDS.grant,
  asOf: '2026-05-01',
  daysToNextReport: 60,
  progress: { unlinked: false, mode: 'count', done: 3, total: 10, ratio: 0.3 },
  health: {
    status: 'at_risk',
    reasons: [
      { code: 'behind_schedule', value: 0.2 },
      { code: 'blocked_work', value: 2 },
    ],
  },
  obligations: [
    {
      obligationId: IDS.obligation,
      kind: 'deliverable',
      title: 'Train 40 volunteer coaches',
      progress: { unlinked: false, mode: 'count', done: 3, total: 10, ratio: 0.3 },
      health: { status: 'at_risk', reasons: [{ code: 'blocked_work', value: 2 }] },
    },
  ],
  truncated: false,
  unavailableLinks: 0,
  ...patch,
});
