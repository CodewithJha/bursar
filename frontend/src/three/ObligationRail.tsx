import { useMemo } from 'react';
import type { Grant, GrantHealth, Obligation } from '../../../src/contracts';
import { copy } from '../copy/en';
import { formatDate, todayIso } from '../lib/format';
import { useLocale } from '../lib/locale';
import { RAIL } from './layout';
import { railParts } from './models';
import { Scene3D } from './Scene3D';

const NEEDS_ATTENTION = ['at_risk', 'overdue'];

/** Due dates across the grant period. The obligations table below it is the text equivalent. */
export function ObligationRail({
  grant,
  obligations,
  health,
}: {
  grant: Grant;
  obligations: Obligation[];
  health: GrantHealth | undefined;
}): React.JSX.Element {
  const locale = useLocale();
  const { periodStart, periodEnd } = grant.payload;
  const today = todayIso();
  const parts = useMemo(
    () => railParts(obligations, health, { start: periodStart, end: periodEnd }, today),
    [obligations, health, periodStart, periodEnd, today],
  );
  const dated = obligations.filter((obligation) => obligation.dueDate);
  const attention = dated.filter((obligation) => {
    const status = health?.obligations.find(
      (entry) => entry.obligationId === obligation.obligationId,
    )?.health.status;
    return status !== undefined && NEEDS_ATTENTION.includes(status);
  }).length;
  return (
    <Scene3D
      fluid
      tilt
      parts={parts}
      size={{ width: RAIL.fallbackWidth, height: RAIL.height }}
      caption={copy.scenes.rail(
        dated.length,
        obligations.length - dated.length,
        attention,
        formatDate(today, locale),
      )}
    />
  );
}
