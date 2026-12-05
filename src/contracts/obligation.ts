import { z } from 'zod';
import { OBLIGATION_KINDS } from '../config/constants';
import {
  idSchema,
  isoDateSchema,
  isoTimestampSchema,
  schemaVersionSchema,
  textSchema,
  titleSchema,
} from './common';

export const obligationKindSchema = z.enum(OBLIGATION_KINDS);

const obligationPayloadSchema = z.object({
  title: titleSchema,
  description: textSchema.optional(),
  target: z.number().nonnegative().optional(),
  unit: titleSchema.optional(),
  windowStart: isoDateSchema.optional(),
  windowEnd: isoDateSchema.optional(),
  restrictionText: textSchema.optional(),
});

export const saveObligationInputSchema = obligationPayloadSchema.extend({
  obligationId: idSchema.optional(),
  grantId: idSchema,
  kind: obligationKindSchema,
  dueDate: isoDateSchema.optional(),
});

export const obligationSchema = z.object({
  obligationId: idSchema,
  grantId: idSchema,
  kind: obligationKindSchema,
  dueDate: isoDateSchema.optional(),
  createdAt: isoTimestampSchema,
  schemaVersion: schemaVersionSchema,
  payload: obligationPayloadSchema,
});

export type SaveObligationInput = z.infer<typeof saveObligationInputSchema>;
export type Obligation = z.infer<typeof obligationSchema>;
