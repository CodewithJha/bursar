import { LIMITS, SCHEMA_VERSION } from '../config/constants';
import { userError } from '../config/errors';
import { ENTITIES, ERROR_CODES } from '../config/keys';
import type { Link, SaveLinkInput } from '../contracts';
import type { ClockPort, IdPort, Logger, StoragePort } from './ports';
import { loadLinks } from './shared';

type Deps = { storage: StoragePort; clock: ClockPort; ids: IdPort; logger: Logger };

export type LinkService = {
  linkWork(input: SaveLinkInput): Promise<Link>;
  unlinkWork(linkId: string): Promise<void>;
};

export function createLinkService({ storage, clock, ids, logger }: Deps): LinkService {
  return {
    async linkWork({ grantId, obligationId, ...payload }) {
      const obligation = await storage.get(ENTITIES.obligation, obligationId);
      if (obligation?.grantId !== grantId) throw userError(ERROR_CODES.notFound);
      const existing = await loadLinks(storage, obligationId);
      if (existing.length >= LIMITS.maxLinksPerObligation) {
        throw userError(ERROR_CODES.validationFailed, { fields: ['obligationId'] });
      }
      const link: Link = {
        linkId: ids.newId(),
        grantId,
        obligationId,
        createdAt: clock.now().toISOString(),
        schemaVersion: SCHEMA_VERSION,
        payload,
      };
      await storage.put(ENTITIES.link, link);
      logger.info('link.saved', { grantId, obligationId, type: payload.type });
      return link;
    },

    async unlinkWork(linkId) {
      if (!(await storage.get(ENTITIES.link, linkId))) throw userError(ERROR_CODES.notFound);
      await storage.remove(ENTITIES.link, linkId);
      logger.info('link.removed', { linkId });
    },
  };
}
