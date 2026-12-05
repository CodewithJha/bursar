import { z } from 'zod';
import { GRANT_STATUSES } from '../config/constants';
import { healthSchema } from './health';
import {
  currencySchema,
  idSchema,
  isoDateSchema,
  isoTimestampSchema,
  pageIdSchema,
  schemaVersionSchema,
  titleSchema,
} from './common';

export const grantStatusSchema = z.enum(GRANT_STATUSES);

const grantFields = z.object({
  funder: titleSchema,
  title: titleSchema,
  /** Money is an integer in minor units plus a currency code. */
  amountMinor: z.number().int().nonnegative(),
  currency: currencySchema,
  periodStart: isoDateSchema,
  periodEnd: isoDateSchema,
  sourcePageId: pageIdSchema.optional(),
});

const periodIsOrdered = (value: { periodStart: string; periodEnd: string }): boolean =>
  value.periodEnd >= value.periodStart;
const periodMessage = { message: 'periodEnd must not be before periodStart', path: ['periodEnd'] };

/** What a user or the agent submits; the server adds ids, status and timestamps. */
export const saveGrantInputSchema = grantFields
  .extend({ grantId: idSchema.optional() })
  .refine(periodIsOrdered, periodMessage);

export const grantSchema = z.object({
  grantId: idSchema,
  status: grantStatusSchema,
  /** Mirrors the earliest open report obligation (NO_REPORT_DUE if none); backs the by-status-due index. */
  nextReportDue: isoDateSchema,
  schemaVersion: schemaVersionSchema,
  payload: grantFields
    .extend({
      createdAt: isoTimestampSchema,
      updatedAt: isoTimestampSchema,
      /** Last computed health, saved by getGrantStatus so the list needs no Jira calls. */
      health: healthSchema.extend({ computedAt: isoTimestampSchema }).optional(),
    })
    .refine(periodIsOrdered, periodMessage),
});

export type SaveGrantInput = z.infer<typeof saveGrantInputSchema>;
export type Grant = z.infer<typeof grantSchema>;
