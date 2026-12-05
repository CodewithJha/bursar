import { ISO_DATE_LENGTH, LIMITS } from '../config/constants';
import { userError } from '../config/errors';
import { ENTITIES, ERROR_CODES, INDEXES } from '../config/keys';
import type { Grant, Link, Obligation } from '../contracts';
import type { ClockPort, StoragePort } from './ports';

/** Today's UTC date as YYYY-MM-DD, from the injected clock. */
export const todayOf = (clock: ClockPort): string =>
  clock.now().toISOString().slice(0, ISO_DATE_LENGTH);

export async function requireGrant(storage: StoragePort, grantId: string): Promise<Grant> {
  const grant = await storage.get(ENTITIES.grant, grantId);
  if (!grant) throw userError(ERROR_CODES.notFound);
  return grant;
}

/** All obligations of a grant; saves cap them at maxObligationsPerGrant, which is one store page. */
export async function loadObligations(
  storage: StoragePort,
  grantId: string,
): Promise<Obligation[]> {
  const page = await storage.query(ENTITIES.obligation, {
    index: INDEXES.obligationByGrant.name,
    partition: [grantId],
    limit: LIMITS.maxObligationsPerGrant,
  });
  return page.items;
}

/** All links of an obligation; saves cap them at maxLinksPerObligation. */
export async function loadLinks(storage: StoragePort, obligationId: string): Promise<Link[]> {
  const page = await storage.query(ENTITIES.link, {
    index: INDEXES.linkByObligation.name,
    partition: [obligationId],
    limit: LIMITS.maxLinksPerObligation,
  });
  return page.items;
}
