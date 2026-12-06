import { z } from 'zod';
import { LIMITS } from '../config/constants';
import { idSchema, pageIdSchema } from './common';
import { grantStatusSchema, saveGrantInputSchema } from './grant';
import { buildReportPackRequestSchema, publishReportRequestSchema } from './report';
import { saveLinkInputSchema } from './link';
import { saveObligationInputSchema } from './obligation';

export const grantIdRequestSchema = z.object({ grantId: idSchema });
export const linkIdRequestSchema = z.object({ linkId: idSchema });

/** Rovo action input: the Confluence page that holds an award letter. */
export const awardLetterRequestSchema = z.object({ pageId: pageIdSchema });

/**
 * What the server needs to find related context: the platform adds `context` to resolver and
 * action payloads, and its cloudId builds the Teamwork Graph ARIs. The frontend sends only grantId.
 */
export const findRelatedRequestSchema = grantIdRequestSchema.extend({
  context: z.object({ cloudId: z.string().min(1) }),
});

export const listGrantsRequestSchema = z.object({
  /** Grants are indexed per status; defaults to active. */
  status: grantStatusSchema.optional(),
  limit: z.number().int().min(1).max(LIMITS.listPageSize).optional(),
  cursor: z.string().max(LIMITS.cursorChars).optional(),
});

/** Request payload per resolver name; the frontend and handlers share these. */
export const resolverRequests = {
  listGrants: listGrantsRequestSchema,
  getGrant: grantIdRequestSchema,
  saveGrant: saveGrantInputSchema,
  activateGrant: grantIdRequestSchema,
  closeGrant: grantIdRequestSchema,
  reopenGrant: grantIdRequestSchema,
  saveObligation: saveObligationInputSchema,
  linkWork: saveLinkInputSchema,
  unlinkWork: linkIdRequestSchema,
  getGrantStatus: grantIdRequestSchema,
  findRelatedContext: grantIdRequestSchema,
  buildReportPack: buildReportPackRequestSchema,
  publishReport: publishReportRequestSchema,
  loadSampleGrants: z.object({}),
} as const;

/** Rovo action input: one JSON string the model produced, validated by the service. */
export const saveGrantDraftInputSchema = z.object({
  grantJson: z.string().min(1).max(LIMITS.maxGrantJsonChars),
});

export type ListGrantsRequest = z.infer<typeof listGrantsRequestSchema>;
export type SaveGrantDraftInput = z.infer<typeof saveGrantDraftInputSchema>;
