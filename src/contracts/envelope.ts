import { z } from 'zod';
import { ERROR_CODES } from '../config/keys';

export const errorCodeSchema = z.enum(Object.values(ERROR_CODES));

export const errorEnvelopeSchema = z.object({
  ok: z.literal(false),
  error: z.object({
    code: errorCodeSchema,
    /** User-safe text only; details stay in the log. */
    message: z.string(),
    /** Field paths that failed validation, so a caller (or the agent) can retry. */
    fields: z.array(z.string()),
  }),
});

function successSchema<T extends z.ZodType>(data: T) {
  return z.object({ ok: z.literal(true), data, warnings: z.array(z.string()) });
}

/** Every resolver and action returns { ok, data, warnings } or { ok: false, error }. */
export function envelopeSchema<T extends z.ZodType>(
  data: T,
): z.ZodDiscriminatedUnion<[ReturnType<typeof successSchema<T>>, typeof errorEnvelopeSchema]> {
  return z.discriminatedUnion('ok', [successSchema(data), errorEnvelopeSchema]);
}

export type ErrorEnvelope = z.infer<typeof errorEnvelopeSchema>;
export type Envelope<T> = { ok: true; data: T; warnings: string[] } | ErrorEnvelope;
