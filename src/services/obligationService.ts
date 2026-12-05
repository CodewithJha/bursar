import { LIMITS, NO_REPORT_DUE, SCHEMA_VERSION } from '../config/constants';
import { userError } from '../config/errors';
import { ENTITIES, ERROR_CODES } from '../config/keys';
import type { Obligation, SaveObligationInput } from '../contracts';
import type { ClockPort, IdPort, Logger, StoragePort } from './ports';
import { loadObligations, requireGrant, todayOf } from './shared';

type Deps = { storage: StoragePort; clock: ClockPort; ids: IdPort; logger: Logger };

export type ObligationService = {
  saveObligation(input: SaveObligationInput): Promise<Obligation>;
};

export function createObligationService({ storage, clock, ids, logger }: Deps): ObligationService {
  return {
    async saveObligation({ obligationId, grantId, kind, dueDate, ...payload }) {
      const grant = await requireGrant(storage, grantId);
      const siblings = await loadObligations(storage, grantId);
      const existing = obligationId
        ? siblings.find((obligation) => obligation.obligationId === obligationId)
        : undefined;
      if (obligationId && !existing) throw userError(ERROR_CODES.notFound);
      if (!existing && siblings.length >= LIMITS.maxObligationsPerGrant) {
        throw userError(ERROR_CODES.validationFailed, { fields: ['grantId'] });
      }
      const obligation: Obligation = {
        obligationId: existing?.obligationId ?? ids.newId(),
        grantId,
        kind,
        ...(dueDate ? { dueDate } : {}),
        createdAt: existing?.createdAt ?? clock.now().toISOString(),
        schemaVersion: SCHEMA_VERSION,
        payload,
      };
      await storage.put(ENTITIES.obligation, obligation);

      // grant.nextReportDue backs the by-status-due index, so it must follow the report obligations.
      const today = todayOf(clock);
      const nextReportDue =
        [...siblings.filter((o) => o.obligationId !== obligation.obligationId), obligation]
          .filter((o) => o.kind === 'report' && o.dueDate !== undefined && o.dueDate >= today)
          .map((o) => o.dueDate ?? NO_REPORT_DUE)
          .sort()[0] ?? NO_REPORT_DUE;
      if (nextReportDue !== grant.nextReportDue) {
        await storage.put(ENTITIES.grant, { ...grant, nextReportDue });
      }
      logger.info('obligation.saved', { grantId, obligationId: obligation.obligationId, kind });
      return obligation;
    },
  };
}
