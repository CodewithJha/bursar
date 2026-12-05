import { z } from 'zod';
import { LIMITS, RELATED_KINDS } from '../config/constants';

export const relatedItemSchema = z.object({
  id: z.string(),
  kind: z.enum(RELATED_KINDS),
  title: z.string().max(LIMITS.textChars),
  url: z.string().optional(),
});

/** Partial results come back as items plus envelope warnings, never as an error. */
export const relatedContextSchema = z.object({ items: z.array(relatedItemSchema) });

export type RelatedContext = z.infer<typeof relatedContextSchema>;
