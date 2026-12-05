import type { GrantHealth } from '../../../../src/contracts';
import { copy } from '../../copy/en';
import { Callout } from '../../design/Callout';
import { formatPercent } from '../../lib/format';
import { useLocale } from '../../lib/locale';
import { reasonText } from './reasons';

type Props = { health: GrantHealth | undefined; warnings: string[] };

export function StatusSection({ health, warnings }: Props): React.JSX.Element {
  const locale = useLocale();
  const days = health?.daysToNextReport ?? null;

  return (
    <section className="stack" aria-label={copy.detail.statusHeading}>
      <h2>{copy.detail.statusHeading}</h2>
      {health ? (
        <>
          {!health.progress.unlinked ? (
            <p className="mono">
              {copy.detail.progress(
                health.progress.done,
                health.progress.total,
                copy.detail.units[health.progress.mode],
                formatPercent(health.progress.ratio, locale),
              )}
            </p>
          ) : null}
          <ul className="reasons">
            {health.health.reasons.map((reason) => (
              <li key={reason.code}>{reasonText(reason, locale)}</li>
            ))}
          </ul>
          {days === null ? null : (
            <p>
              {days < 0
                ? copy.detail.reportPastDue(String(-days))
                : copy.detail.nextReport(String(days))}
            </p>
          )}
        </>
      ) : (
        <Callout tone="warning" lead={copy.detail.note}>
          {copy.detail.statusFailed}
        </Callout>
      )}
      {warnings.map((warning) => (
        <Callout key={warning} tone="warning" lead={copy.detail.note}>
          {warning}
        </Callout>
      ))}
    </section>
  );
}
