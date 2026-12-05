import { LIMITS, NO_REPORT_DUE, SCHEMA_VERSION } from '../config/constants';
import { userError } from '../config/errors';
import { ENTITIES, ERROR_CODES, INDEXES } from '../config/keys';
import {
  saveGrantInputSchema,
  type Grant,
  type GrantDetail,
  type ListGrantsRequest,
  type SaveGrantInput,
} from '../contracts';
import type { ClockPort, IdPort, Logger, Page, StoragePort } from './ports';
import { loadLinks, loadObligations, requireGrant } from './shared';

type Deps = { storage: StoragePort; clock: ClockPort; ids: IdPort; logger: Logger };

export type GrantService = {
  listGrants(request: ListGrantsRequest): Promise<Page<Grant>>;
  getGrant(grantId: string): Promise<GrantDetail>;
  saveGrant(input: SaveGrantInput): Promise<Grant>;
  /** Validates a model-produced JSON string and stores a new draft; any grantId in it is ignored. */
  saveGrantDraft(grantJson: string): Promise<Grant>;
  activateGrant(grantId: string): Promise<Grant>;
  closeGrant(grantId: string): Promise<Grant>;
  /** Closed grants return to active; a draft was never closed, so it is refused. */
  reopenGrant(grantId: string): Promise<Grant>;
};

export function createGrantService({ storage, clock, ids, logger }: Deps): GrantService {
  async function saveGrant({ grantId, ...fields }: SaveGrantInput): Promise<Grant> {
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
  }

  async function moveTo(
    grantId: string,
    from: Grant['status'][],
    to: Grant['status'],
  ): Promise<Grant> {
    const grant = await requireGrant(storage, grantId);
    if (grant.status === to) return grant;
    if (!from.includes(grant.status)) {
      throw userError(ERROR_CODES.validationFailed, { fields: ['status'] });
    }
    const moved: Grant = {
      ...grant,
      status: to,
      payload: { ...grant.payload, updatedAt: clock.now().toISOString() },
    };
    await storage.put(ENTITIES.grant, moved);
    logger.info('grant.status_changed', { grantId, status: to });
    return moved;
  }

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

    saveGrant,

    saveGrantDraft(grantJson) {
      let raw: unknown;
      try {
        raw = JSON.parse(grantJson);
      } catch {
        throw userError(ERROR_CODES.validationFailed, { fields: ['grantJson'] });
      }
      const { grantId, ...fields } = saveGrantInputSchema.parse(raw);
      if (grantId) logger.warn('grant.draft.id_ignored');
      return saveGrant(fields);
    },

    activateGrant: (grantId) => moveTo(grantId, ['draft'], 'active'),
    closeGrant: (grantId) => moveTo(grantId, ['draft', 'active'], 'closed'),
    reopenGrant: (grantId) => moveTo(grantId, ['closed'], 'active'),
  };
}
