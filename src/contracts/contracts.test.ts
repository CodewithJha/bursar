import { describe, expect, it } from 'vitest';
import { NO_REPORT_DUE } from '../config/constants';
import { ERROR_CODES } from '../config/keys';
import {
  envelopeSchema,
  grantSchema,
  linkSchema,
  obligationSchema,
  reportRunSchema,
  resolverRequests,
  saveGrantDraftInputSchema,
  saveGrantInputSchema,
  saveLinkInputSchema,
  saveObligationInputSchema,
} from '.';

const id = '3f2b8c1e-5a4d-4e7b-9c3a-1d2e3f4a5b6c';
const other = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
const stamp = '2026-01-15T10:00:00.000Z';

const grantInput = {
  funder: 'Riverside Foundation',
  title: 'Reading Together 2026',
  amountMinor: 5_000_000,
  currency: 'GBP',
  periodStart: '2026-01-01',
  periodEnd: '2026-12-31',
};

describe('grant contracts', () => {
  it('accepts a valid input and an optional source page', () => {
    expect(saveGrantInputSchema.safeParse(grantInput).success).toBe(true);
    expect(saveGrantInputSchema.safeParse({ ...grantInput, sourcePageId: '123' }).success).toBe(
      true,
    );
  });

  it.each([
    ['empty title', { title: '  ' }, 'title'],
    ['fractional amount', { amountMinor: 1.5 }, 'amountMinor'],
    ['negative amount', { amountMinor: -1 }, 'amountMinor'],
    ['lowercase currency', { currency: 'gbp' }, 'currency'],
    ['bad date', { periodStart: '2026-13-01' }, 'periodStart'],
    ['end before start', { periodEnd: '2025-12-31' }, 'periodEnd'],
  ])('rejects %s at the right path', (_name, patch, path) => {
    const result = saveGrantInputSchema.safeParse({ ...grantInput, ...patch });
    expect(result.error?.issues[0]?.path).toEqual([path]);
  });

  it('parses a stored record and rejects an unknown status', () => {
    const record = {
      grantId: id,
      status: 'draft',
      nextReportDue: NO_REPORT_DUE,
      schemaVersion: 1,
      payload: { ...grantInput, createdAt: stamp, updatedAt: stamp },
    };
    expect(grantSchema.safeParse(record).success).toBe(true);
    expect(grantSchema.safeParse({ ...record, status: 'open' }).success).toBe(false);
    expect(grantSchema.safeParse({ ...record, schemaVersion: 0 }).success).toBe(false);
    expect(grantSchema.safeParse({ ...record, nextReportDue: undefined }).success).toBe(false);
  });
});

describe('obligation and link contracts', () => {
  it('validates obligations', () => {
    const input = { grantId: id, kind: 'deliverable', title: 'Train 40 volunteers', target: 40 };
    expect(saveObligationInputSchema.safeParse(input).success).toBe(true);
    expect(saveObligationInputSchema.safeParse({ ...input, kind: 'other' }).success).toBe(false);
    expect(saveObligationInputSchema.safeParse({ ...input, target: -1 }).success).toBe(false);
    expect(
      obligationSchema.safeParse({
        obligationId: other,
        grantId: id,
        kind: 'report',
        dueDate: '2026-06-30',
        createdAt: stamp,
        schemaVersion: 1,
        payload: { title: 'Interim report' },
      }).success,
    ).toBe(true);
  });

  it('validates links and bounds the value', () => {
    const input = { grantId: id, obligationId: other, type: 'jql', value: 'project = PROJ' };
    expect(saveLinkInputSchema.safeParse(input).success).toBe(true);
    expect(saveLinkInputSchema.safeParse({ ...input, value: 'x'.repeat(1001) }).success).toBe(
      false,
    );
    expect(saveLinkInputSchema.safeParse({ ...input, type: 'url' }).success).toBe(false);
    for (const type of ['issue', 'epic']) {
      expect(saveLinkInputSchema.safeParse({ ...input, type, value: 'PROJ-1' }).success).toBe(true);
      expect(saveLinkInputSchema.safeParse({ ...input, type, value: 'not a key' }).success).toBe(
        false,
      );
    }
    expect(
      linkSchema.safeParse({
        linkId: id,
        grantId: id,
        obligationId: other,
        createdAt: stamp,
        schemaVersion: 1,
        payload: { type: 'issue', value: 'PROJ-1' },
      }).success,
    ).toBe(true);
  });
});

describe('report run, requests and envelope', () => {
  it('validates a report run', () => {
    const record = {
      reportRunId: id,
      grantId: other,
      createdAt: stamp,
      schemaVersion: 1,
      payload: {
        periodStart: '2026-01-01',
        periodEnd: '2026-06-30',
        status: 'published',
        confluenceUrl: 'https://example.atlassian.net/wiki/spaces/PROJ/pages/1',
        citationCount: 4,
        gapsCount: 1,
      },
    };
    expect(reportRunSchema.safeParse(record).success).toBe(true);
    const negative = { ...record, payload: { ...record.payload, gapsCount: -1 } };
    expect(reportRunSchema.safeParse(negative).success).toBe(false);
  });

  it('bounds resolver and action requests', () => {
    expect(resolverRequests.listGrants.safeParse({ limit: 50 }).success).toBe(true);
    expect(resolverRequests.listGrants.safeParse({ limit: 51 }).success).toBe(false);
    expect(resolverRequests.getGrant.safeParse({ grantId: 'nope' }).success).toBe(false);
    expect(saveGrantDraftInputSchema.safeParse({ grantJson: '{}' }).success).toBe(true);
    expect(saveGrantDraftInputSchema.safeParse({ grantJson: '' }).success).toBe(false);
  });

  it('discriminates success and error envelopes', () => {
    const schema = envelopeSchema(resolverRequests.getGrant);
    expect(schema.safeParse({ ok: true, data: { grantId: id }, warnings: [] }).success).toBe(true);
    const failure = { code: ERROR_CODES.validationFailed, message: 'bad', fields: ['title'] };
    expect(schema.safeParse({ ok: false, error: failure }).success).toBe(true);
    const unknown = { ok: false, error: { ...failure, code: 'NOPE' } };
    expect(schema.safeParse(unknown).success).toBe(false);
    expect(schema.safeParse({ ok: true, data: {}, warnings: [] }).success).toBe(false);
  });
});
