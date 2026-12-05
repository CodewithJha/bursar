import { z } from 'zod';
import {
  HEALTH_REASONS,
  HEALTH_STATUSES,
  OBLIGATION_KINDS,
  PROGRESS_MODES,
} from '../config/constants';
import { idSchema, isoDateSchema, titleSchema } from './common';
import { grantSchema } from './grant';
import { linkSchema } from './link';
import { obligationSchema } from './obligation';

const progressSchema = z.object({
  unlinked: z.boolean(),
  mode: z.enum(PROGRESS_MODES),
  done: z.number(),
  total: z.number(),
  ratio: z.number(),
});

const healthSchema = z.object({
  status: z.enum(HEALTH_STATUSES),
  reasons: z.array(
    z.object({ code: z.enum(Object.values(HEALTH_REASONS)), value: z.number().optional() }),
  ),
});

const trackedSchema = z.object({ progress: progressSchema, health: healthSchema });

export const grantHealthSchema = trackedSchema.extend({
  grantId: idSchema,
  asOf: isoDateSchema,
  /** Days to the next scheduled report; null when none is. */
  daysToNextReport: z.number().nullable(),
  obligations: z.array(
    trackedSchema.extend({
      obligationId: idSchema,
      kind: z.enum(OBLIGATION_KINDS),
      title: titleSchema,
    }),
  ),
  /** True when the Jira page cap stopped the search, so the numbers may undercount. */
  truncated: z.boolean(),
  /** Links whose Jira search failed; their work is left out of the numbers. */
  unavailableLinks: z.number().int().min(0),
});

export const grantDetailSchema = z.object({
  grant: grantSchema,
  obligations: z.array(obligationSchema),
  links: z.array(linkSchema),
});

export type GrantHealth = z.infer<typeof grantHealthSchema>;
export type GrantDetail = z.infer<typeof grantDetailSchema>;
