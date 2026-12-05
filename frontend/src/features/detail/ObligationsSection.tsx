import { useId, useState } from 'react';
import type { GrantDetail as Detail, GrantHealth } from '../../../../src/contracts';
import { copy } from '../../copy/en';
import { PlusIcon } from '../../design/icons';
import { StatusMark } from '../../design/StatusMark';
import { formatDate } from '../../lib/format';
import { useLocale } from '../../lib/locale';
import { ObligationForm } from './ObligationForm';

type Props = {
  grantId: string;
  obligations: Detail['obligations'];
  health: GrantHealth | undefined;
  onChanged: () => void;
};

export function ObligationsSection({
  grantId,
  obligations,
  health,
  onChanged,
}: Props): React.JSX.Element {
  const [adding, setAdding] = useState(false);
  const locale = useLocale();
  const headingId = useId();
  const healthOf = (obligationId: string) =>
    health?.obligations.find((entry) => entry.obligationId === obligationId);

  return (
    <section className="stack" aria-labelledby={headingId}>
      <h2 id={headingId}>{copy.detail.obligationsHeading}</h2>
      {obligations.length === 0 ? (
        <p>{copy.detail.noObligations}</p>
      ) : (
        <div className="table-scroll">
          <table className="ledger" aria-labelledby={headingId}>
            <thead>
              <tr>
                <th scope="col">{copy.detail.obligationColumns.kind}</th>
                <th scope="col">{copy.detail.obligationColumns.title}</th>
                <th scope="col">{copy.detail.obligationColumns.due}</th>
                <th scope="col" className="num">
                  {copy.detail.obligationColumns.progress}
                </th>
                <th scope="col">{copy.detail.obligationColumns.status}</th>
              </tr>
            </thead>
            <tbody>
              {obligations.map((obligation) => {
                const entry = healthOf(obligation.obligationId);
                return (
                  <tr key={obligation.obligationId}>
                    <td>{copy.kinds[obligation.kind]}</td>
                    <th scope="row">{obligation.payload.title}</th>
                    <td className="mono">
                      {obligation.dueDate
                        ? formatDate(obligation.dueDate, locale)
                        : copy.detail.noDate}
                    </td>
                    <td className="num">
                      {entry && !entry.progress.unlinked
                        ? `${String(entry.progress.done)}/${String(entry.progress.total)}`
                        : ''}
                    </td>
                    <td>{entry ? <StatusMark status={entry.health.status} /> : null}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {adding ? (
        <ObligationForm
          grantId={grantId}
          onSaved={() => {
            setAdding(false);
            onChanged();
          }}
          onCancel={() => {
            setAdding(false);
          }}
        />
      ) : (
        <div>
          <button
            type="button"
            className="button button-secondary"
            onClick={() => {
              setAdding(true);
            }}
          >
            <PlusIcon />
            {copy.detail.addObligation}
          </button>
        </div>
      )}
    </section>
  );
}
