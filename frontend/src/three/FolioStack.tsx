import { useMemo } from 'react';
import type { Grant } from '../../../src/contracts';
import { copy } from '../copy/en';
import { request } from '../lib/api';
import { todayIso } from '../lib/format';
import { useAsync } from '../lib/useAsync';
import { FOLIO } from './layout';
import { folioParts, grantStatus } from './models';
import { Scene3D } from './Scene3D';

const NEEDS_ATTENTION = ['at_risk', 'overdue'];
const OPEN_STATUSES: Grant['status'][] = ['active', 'draft'];

/** One slab per active or draft grant (drafts lighter). The grant list beside it stays the accessible control. */
export function FolioStack({
  grants,
  onSelect,
}: {
  grants: Grant[];
  onSelect: (grantId: string) => void;
}): React.JSX.Element | null {
  const shown = useMemo(
    () => grants.filter((grant) => OPEN_STATUSES.includes(grant.status)),
    [grants],
  );
  const [config] = useAsync(() => request('getPublicConfig'), []);
  const leadDays = config.status === 'ready' ? config.data.reportLeadDays : undefined;
  const parts = useMemo(
    () => (leadDays === undefined ? [] : folioParts(shown, todayIso(), leadDays)),
    [shown, leadDays],
  );
  if (shown.length === 0 || leadDays === undefined) return null;
  const drafts = shown.filter((grant) => grant.status === 'draft').length;
  const attention = shown.filter((grant) => NEEDS_ATTENTION.includes(grantStatus(grant))).length;
  return (
    <Scene3D
      parts={parts}
      size={FOLIO.size}
      caption={copy.scenes.folio(
        shown.length - drafts,
        drafts,
        attention,
        Math.max(0, shown.length - FOLIO.max),
      )}
      onSelect={onSelect}
    />
  );
}
