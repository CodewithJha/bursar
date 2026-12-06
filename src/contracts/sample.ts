import { z } from 'zod';

export const sampleLoadResultSchema = z.object({
  /** Sample grants stored by this call; 0 when they were already loaded. */
  created: z.number().int().nonnegative(),
});

export type SampleLoadResult = z.infer<typeof sampleLoadResultSchema>;
