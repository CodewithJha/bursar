import { z } from 'zod';
import { LIMITS, LINK_TYPES } from '../config/constants';
import { idSchema, isoTimestampSchema, schemaVersionSchema, titleSchema } from './common';

export const linkTypeSchema = z.enum(LINK_TYPES);

const linkPayloadSchema = z.object({
  type: linkTypeSchema,
  /** Issue key, epic key or JQL text; JQL only ever reaches Jira through the adapter's builder. */
  value: z.string().trim().min(1).max(LIMITS.maxJqlChars),
  label: titleSchema.optional(),
});

export const saveLinkInputSchema = linkPayloadSchema.extend({
  grantId: idSchema,
  obligationId: idSchema,
});

export const linkSchema = z.object({
  linkId: idSchema,
  grantId: idSchema,
  obligationId: idSchema,
  createdAt: isoTimestampSchema,
  schemaVersion: schemaVersionSchema,
  payload: linkPayloadSchema,
});

export type SaveLinkInput = z.infer<typeof saveLinkInputSchema>;
export type Link = z.infer<typeof linkSchema>;
