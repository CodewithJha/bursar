import { z } from 'zod';
import { REPORT_RUN_STATUSES } from '../config/constants';
import {
  idSchema,
  isoDateSchema,
  isoTimestampSchema,
  pageIdSchema,
  schemaVersionSchema,
} from './common';

export const reportRunSchema = z.object({
  reportRunId: idSchema,
  grantId: idSchema,
  createdAt: isoTimestampSchema,
  schemaVersion: schemaVersionSchema,
  payload: z.object({
    periodStart: isoDateSchema,
    periodEnd: isoDateSchema,
    status: z.enum(REPORT_RUN_STATUSES),
    confluencePageId: pageIdSchema.optional(),
    confluenceUrl: z.url().optional(),
    citationCount: z.number().int().nonnegative(),
    gapsCount: z.number().int().nonnegative(),
  }),
});

export type ReportRun = z.infer<typeof reportRunSchema>;
