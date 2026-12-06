import { invoke } from '@forge/bridge';
import { z } from 'zod';
import {
  envelopeSchema,
  grantDetailSchema,
  grantHealthSchema,
  grantSchema,
  linkSchema,
  obligationSchema,
  publicConfigSchema,
  relatedContextSchema,
  sampleLoadResultSchema,
  publishResultSchema,
  reportPackSchema,
  type ErrorEnvelope,
  type resolverRequests,
} from '../../../src/contracts';
import { copy } from '../copy/en';

const grantPageSchema = z.object({
  items: z.array(grantSchema),
  nextCursor: z.string().optional(),
  skipped: z.number(),
});

/** Response payload per resolver; keys must match `resolverRequests` plus the config resolver. */
const responses = {
  getPublicConfig: publicConfigSchema,
  listGrants: grantPageSchema,
  getGrant: grantDetailSchema,
  saveGrant: grantSchema,
  activateGrant: grantSchema,
  closeGrant: grantSchema,
  reopenGrant: grantSchema,
  saveObligation: obligationSchema,
  linkWork: linkSchema,
  unlinkWork: z.null(),
  getGrantStatus: grantHealthSchema,
  findRelatedContext: relatedContextSchema,
  buildReportPack: reportPackSchema,
  publishReport: publishResultSchema,
  loadSampleGrants: sampleLoadResultSchema,
} as const;

type Responses = typeof responses;
type Requests = typeof resolverRequests;
type Name = keyof Responses;
type Payload<K extends Name> = K extends keyof Requests ? z.input<Requests[K]> : undefined;

export type ApiResult<T> = { data: T; warnings: string[] };

/** A failed call: the server's error envelope, or a local one when the reply was unusable. */
export class ApiError extends Error {
  readonly code: ErrorEnvelope['error']['code'];
  readonly fields: string[];

  constructor(error: ErrorEnvelope['error']) {
    super(error.message);
    this.code = error.code;
    this.fields = error.fields;
  }
}

const unusableReply: ErrorEnvelope['error'] = {
  code: 'INTERNAL',
  message: copy.errors.unexpected,
  fields: [],
};

/** Invokes a resolver, validates the envelope and returns its data, or throws ApiError. */
export async function request<K extends Name>(
  name: K,
  ...[payload]: Payload<K> extends undefined ? [] : [Payload<K>]
): Promise<ApiResult<z.infer<Responses[K]>>> {
  const parsed = envelopeSchema(responses[name]).safeParse(
    await invoke(name, payload as Record<string, unknown> | undefined),
  );
  if (!parsed.success) throw new ApiError(unusableReply);
  if (!parsed.data.ok) throw new ApiError(parsed.data.error);
  return { data: parsed.data.data as z.infer<Responses[K]>, warnings: parsed.data.warnings };
}
