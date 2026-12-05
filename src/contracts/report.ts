import { z } from 'zod';
import { LIMITS, OBLIGATION_KINDS } from '../config/constants';
import { idSchema, isoDateSchema, titleSchema } from './common';
import { reportRunSchema } from './reportRun';

const periodFields = {
  grantId: idSchema,
  periodStart: isoDateSchema,
  periodEnd: isoDateSchema,
};
const periodIsOrdered = (value: { periodStart: string; periodEnd: string }): boolean =>
  value.periodEnd >= value.periodStart;
const periodMessage = { message: 'periodEnd must not be before periodStart', path: ['periodEnd'] };

export const buildReportPackRequestSchema = z
  .object(periodFields)
  .refine(periodIsOrdered, periodMessage);

/** Without a narrative the server writes one from the pack; with one, every sentence is checked. */
export const publishReportRequestSchema = z
  .object({
    ...periodFields,
    narrativeMarkdown: z.string().trim().min(1).max(LIMITS.maxNarrativeChars).optional(),
  })
  .refine(periodIsOrdered, periodMessage);

export const evidencePackSchema = z.object({
  period: z.object({ start: isoDateSchema, end: isoDateSchema }),
  items: z.array(
    z.object({
      obligationId: idSchema,
      title: titleSchema,
      kind: z.enum(OBLIGATION_KINDS),
      target: z.number().optional(),
      unit: z.string().optional(),
      completed: z.array(z.object({ key: z.string(), summary: z.string() })),
    }),
  ),
  gaps: z.array(
    z.object({
      obligationId: idSchema,
      title: titleSchema,
      completed: z.number(),
      target: z.number().optional(),
    }),
  ),
  /** Sorted, unique issue keys a narrative may cite. */
  allowedKeys: z.array(z.string()),
});

export const reportPackSchema = z.object({
  pack: evidencePackSchema,
  /** True when the Jira page cap stopped a search, so counts may be too low. */
  truncated: z.boolean(),
  unavailableLinks: z.number().int().min(0),
});

export const rejectedSentenceSchema = z.object({
  sentence: z.string(),
  reason: z.enum(['unknown_citation', 'missing_citation']),
  unknownKeys: z.array(z.string()),
});

/** A rejected narrative publishes nothing; the sentences say what to fix. */
export const publishResultSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('published'), reportRun: reportRunSchema }),
  z.object({ status: z.literal('rejected'), rejected: z.array(rejectedSentenceSchema) }),
]);

export type BuildReportPackRequest = z.infer<typeof buildReportPackRequestSchema>;
export type PublishReportRequest = z.infer<typeof publishReportRequestSchema>;
export type ReportPack = z.infer<typeof reportPackSchema>;
export type PublishResult = z.infer<typeof publishResultSchema>;
