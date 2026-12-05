import { z } from 'zod';
import { HEALTH_REASONS, HEALTH_STATUSES } from '../config/constants';

export const healthSchema = z.object({
  status: z.enum(HEALTH_STATUSES),
  reasons: z.array(
    z.object({ code: z.enum(Object.values(HEALTH_REASONS)), value: z.number().optional() }),
  ),
});
