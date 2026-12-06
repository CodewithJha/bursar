import { z } from 'zod';
import { ISSUE_KEY_PATTERN, LIMITS, LINK_TYPES } from '../config/constants';
import { idSchema, isoTimestampSchema, schemaVersionSchema, titleSchema } from './common';

export const linkTypeSchema = z.enum(LINK_TYPES);

const linkFields = z.object({
  type: linkTypeSchema,
  /** Issue key, epic key or JQL text; JQL only ever reaches Jira through the adapter's builder. */
  value: z.string().trim().min(1).max(LIMITS.maxJqlChars),
  label: titleSchema.optional(),
});

/** Issue and epic links hold a key, so a malformed one is rejected when saved, not when status loads. */
const keyedLink = (link: z.infer<typeof linkFields>): boolean =>
  link.type === 'jql' || ISSUE_KEY_PATTERN.test(link.value);
const keyedLinkMessage = { message: 'value must be an issue key such as PROJ-12', path: ['value'] };

const linkPayloadSchema = linkFields.refine(keyedLink, keyedLinkMessage);

export const saveLinkInputSchema = linkFields
  .extend({ grantId: idSchema, obligationId: idSchema })
  .refine(keyedLink, keyedLinkMessage);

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
