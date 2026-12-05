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

/** One slab per active grant. The grant list beside it stays the accessible control. */
export function FolioStack({
  grants,
  onSelect,
}: {
  grants: Grant[];
  onSelect: (grantId: string) => void;
}): React.JSX.Element | null {
  const active = useMemo(() => grants.filter((grant) => grant.status === 'active'), [grants]);
  const [config] = useAsync(() => request('getPublicConfig'), []);
  const leadDays = config.status === 'ready' ? config.data.reportLeadDays : undefined;
  const parts = useMemo(
    () => (leadDays === undefined ? [] : folioParts(active, todayIso(), leadDays)),
    [active, leadDays],
  );
  if (active.length === 0 || leadDays === undefined) return null;
  const attention = active.filter((grant) => NEEDS_ATTENTION.includes(grantStatus(grant))).length;
  return (
    <Scene3D
      parts={parts}
      size={FOLIO.size}
      caption={copy.scenes.folio(active.length, attention, Math.max(0, active.length - FOLIO.max))}
      onSelect={onSelect}
    />
  );
}
