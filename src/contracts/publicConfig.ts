import { z } from 'zod';

/** The only configuration the frontend may read; everything else stays server-side. */
export const publicConfigSchema = z.object({
  featureTwg: z.boolean(),
  featureScheduler: z.boolean(),
  featureDemoSeed: z.boolean(),
});

export type PublicConfig = z.infer<typeof publicConfigSchema>;
