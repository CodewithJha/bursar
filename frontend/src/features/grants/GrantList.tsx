import type { Grant } from '../../../../src/contracts';
import { copy } from '../../copy/en';
import { PlusIcon } from '../../design/icons';
import { StatusMark } from '../../design/StatusMark';
import { request } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import './grants.css';

type Props = {
  grants: Grant[];
  selectedId: string | null;
  onSelect: (grantId: string) => void;
  onAdd: () => void;
  /** Bumps when something changed, so row health is fetched again. */
  version: number;
};

function RowStatus({ grant, version }: { grant: Grant; version: number }): React.JSX.Element {
  const [state] = useAsync(
    () => request('getGrantStatus', { grantId: grant.grantId }),
    [grant.grantId, version],
  );
  if (state.status === 'loading') return <span className="helper">{copy.shell.loading}</span>;
  if (state.status === 'error')
    return <span className="helper">{copy.grants.healthUnavailable}</span>;
  const days = state.data.daysToNextReport;
  const report =
    days === null
      ? copy.grants.noReport
      : days < 0
        ? copy.grants.reportPastDue(String(-days))
        : copy.grants.reportIn(String(days));
  return (
    <>
      <StatusMark status={state.data.health.status} />
      <span className="helper mono">{report}</span>
    </>
  );
}

/** The rail's grant list. Each row is a real button, so the list is fully keyboard operable. */
export function GrantList({
  grants,
  selectedId,
  onSelect,
  onAdd,
  version,
}: Props): React.JSX.Element {
  return (
    <>
      <div className="rail-head">
        <h2>{copy.shell.railHeading}</h2>
        <button type="button" className="button button-secondary" onClick={onAdd}>
          <PlusIcon />
          {copy.grants.add}
        </button>
      </div>
      <ul className="grant-list">
        {grants.map((grant) => (
          <li key={grant.grantId}>
            <button
              type="button"
              className="grant-row"
              aria-current={grant.grantId === selectedId ? 'true' : undefined}
              onClick={() => {
                onSelect(grant.grantId);
              }}
            >
              <span className="grant-row-title">{grant.payload.title}</span>
              <span className="helper">
                {grant.payload.funder}
                {grant.status === 'draft' ? ` · ${copy.grants.draft}` : ''}
              </span>
              <RowStatus grant={grant} version={version} />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
