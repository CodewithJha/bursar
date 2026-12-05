import type { z } from 'zod';
import { ENTITIES } from '../../config/keys';
import { grantSchema, linkSchema, obligationSchema, reportRunSchema } from '../../contracts';
import type { EntityName, EntityRecords } from '../../services/ports';

type Registry = {
  [E in EntityName]: {
    schema: z.ZodType<EntityRecords[E]>;
    idOf: (record: EntityRecords[E]) => string;
  };
};

/** Schema and key per entity; shared by the Forge adapter and the in-memory fake. */
export const REGISTRY: Registry = {
  [ENTITIES.grant]: { schema: grantSchema, idOf: (record) => record.grantId },
  [ENTITIES.obligation]: { schema: obligationSchema, idOf: (record) => record.obligationId },
  [ENTITIES.link]: { schema: linkSchema, idOf: (record) => record.linkId },
  [ENTITIES.reportRun]: { schema: reportRunSchema, idOf: (record) => record.reportRunId },
};
