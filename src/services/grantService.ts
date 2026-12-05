import { LIMITS, NO_REPORT_DUE, SCHEMA_VERSION } from '../config/constants';
import { userError } from '../config/errors';
import { ENTITIES, ERROR_CODES, INDEXES } from '../config/keys';
import type { Grant, GrantDetail, ListGrantsRequest, SaveGrantInput } from '../contracts';
import type { ClockPort, IdPort, Logger, Page, StoragePort } from './ports';
import { loadLinks, loadObligations, requireGrant } from './shared';

type Deps = { storage: StoragePort; clock: ClockPort; ids: IdPort; logger: Logger };

export type GrantService = {
  listGrants(request: ListGrantsRequest): Promise<Page<Grant>>;
  getGrant(grantId: string): Promise<GrantDetail>;
  saveGrant(input: SaveGrantInput): Promise<Grant>;
  activateGrant(grantId: string): Promise<Grant>;
};

export function createGrantService({ storage, clock, ids, logger }: Deps): GrantService {
  return {
    listGrants({ status = 'active', limit = LIMITS.listPageSize, cursor }) {
      return storage.query(ENTITIES.grant, {
        index: INDEXES.grantByStatusDue.name,
        partition: [status],
        limit,
        ...(cursor ? { cursor } : {}),
      });
    },

    async getGrant(grantId) {
      const grant = await requireGrant(storage, grantId);
      const obligations = await loadObligations(storage, grantId);
      const links = (
        await Promise.all(
          obligations.map((obligation) => loadLinks(storage, obligation.obligationId)),
        )
      ).flat();
      return { grant, obligations, links };
    },

    async saveGrant({ grantId, ...fields }) {
      const now = clock.now().toISOString();
      const existing = grantId ? await requireGrant(storage, grantId) : undefined;
      const grant: Grant = existing
        ? { ...existing, payload: { ...existing.payload, ...fields, updatedAt: now } }
        : {
            grantId: ids.newId(),
            status: 'draft',
            nextReportDue: NO_REPORT_DUE,
            schemaVersion: SCHEMA_VERSION,
            payload: { ...fields, createdAt: now, updatedAt: now },
          };
      await storage.put(ENTITIES.grant, grant);
      logger.info('grant.saved', { grantId: grant.grantId, isNew: !existing });
      return grant;
    },

    async activateGrant(grantId) {
      const grant = await requireGrant(storage, grantId);
      if (grant.status === 'active') return grant;
      if (grant.status === 'closed') {
        throw userError(ERROR_CODES.validationFailed, { fields: ['status'] });
      }
      const active: Grant = {
        ...grant,
        status: 'active',
        payload: { ...grant.payload, updatedAt: clock.now().toISOString() },
      };
      await storage.put(ENTITIES.grant, active);
      logger.info('grant.activated', { grantId });
      return active;
    },
  };
}
