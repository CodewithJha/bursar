import { useState } from 'react';
import type { Grant } from '../../../../src/contracts';
import { copy } from '../../copy/en';
import { PlusIcon } from '../../design/icons';
import { StatusMark } from '../../design/StatusMark';
import { request } from '../../lib/api';
import { GRANT_FILTERS, type GrantFilter } from '../../lib/constants';
import { formatDate } from '../../lib/format';
import { useLocale } from '../../lib/locale';
import { FolioStack } from '../../three/FolioStack';
import { SampleLoader } from './SampleLoader';
import './grants.css';

type Props = {
  grants: Grant[];
  filter: GrantFilter;
  onFilter: (filter: GrantFilter) => void;
  selectedId: string | null;
  onSelect: (grantId: string) => void;
  onAdd: () => void;
  onSampleLoaded: () => void;
};

type Summary = { status: NonNullable<Grant['payload']['health']>['status']; date: string };
type Check = { state: 'idle' | 'busy' | 'failed'; summary?: Summary };

const DATE_CHARS = 10;

/** Shows the saved health; the Jira lookup runs only when the person asks for it. */
function RowStatus({ grant }: { grant: Grant }): React.JSX.Element {
  const locale = useLocale();
  const [check, setCheck] = useState<Check>({ state: 'idle' });
  const saved = grant.payload.health;
  const summary =
    check.summary ??
    (saved ? { status: saved.status, date: saved.computedAt.slice(0, DATE_CHARS) } : undefined);

  const refresh = (): void => {
    setCheck({ state: 'busy', ...(summary ? { summary } : {}) });
    request('getGrantStatus', { grantId: grant.grantId }).then(
      ({ data }) => {
        setCheck({ state: 'idle', summary: { status: data.health.status, date: data.asOf } });
      },
      () => {
        setCheck({ state: 'failed', ...(summary ? { summary } : {}) });
      },
    );
  };

  return (
    <>
      {summary ? (
        <>
          <StatusMark status={summary.status} />
          <span className="helper mono">
            {copy.grants.checkedOn(formatDate(summary.date, locale))}
          </span>
        </>
      ) : (
        <span className="helper">{copy.grants.notChecked}</span>
      )}
      {check.state === 'failed' && <span className="helper">{copy.grants.healthUnavailable}</span>}
      <button
        type="button"
        className="button button-tertiary"
        disabled={check.state === 'busy'}
        aria-label={copy.grants.refreshFor(grant.payload.title)}
        onClick={refresh}
      >
        {check.state === 'busy' ? copy.grants.refreshing : copy.grants.refresh}
      </button>
    </>
  );
}

/** The rail's grant list. Each row is a real button, so the list is fully keyboard operable. */
export function GrantList({
  grants,
  filter,
  onFilter,
  selectedId,
  onSelect,
  onAdd,
  onSampleLoaded,
}: Props): React.JSX.Element {
  return (
    <>
      <div className="rail-head">
        <h2>{copy.shell.railHeading}</h2>
        <button type="button" className="button button-secondary" onClick={onAdd}>
          <PlusIcon />
          {copy.grants.add}
        </button>
        <SampleLoader onLoaded={onSampleLoaded} />
      </div>
      <FolioStack grants={grants} onSelect={onSelect} />
      <div className="grant-filters" role="group" aria-label={copy.grants.filterLabel}>
        {(Object.keys(GRANT_FILTERS) as GrantFilter[]).map((key) => (
          <button
            key={key}
            type="button"
            className="button button-tertiary"
            aria-pressed={key === filter}
            onClick={() => {
              onFilter(key);
            }}
          >
            {copy.grants.filters[key]}
          </button>
        ))}
      </div>
      {grants.length === 0 && filter === 'closed' && (
        <p className="helper">{copy.grants.emptyClosed}</p>
      )}
      <ul className="grant-list">
        {grants.map((grant) => (
          <li key={grant.grantId} className="grant-item">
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
            </button>
            <div className="grant-status">
              <RowStatus grant={grant} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
