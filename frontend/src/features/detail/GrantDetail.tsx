import { useId, useState } from 'react';
import type { Grant, GrantDetail as Detail, GrantHealth } from '../../../../src/contracts';
import { copy } from '../../copy/en';
import { Callout } from '../../design/Callout';
import { PlusIcon } from '../../design/icons';
import { Reading } from '../../design/Reading';
import { StatusMark } from '../../design/StatusMark';
import { request } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { formatDate, formatMoney, formatPercent } from '../../lib/format';
import { useLocale } from '../../lib/locale';
import { useAsync } from '../../lib/useAsync';
import { ObligationRail } from '../../three/ObligationRail';
import { RelatedContext } from '../context/RelatedContext';
import { ReportPanel } from '../report/ReportPanel';
import { LinkForm } from './LinkForm';
import { ObligationForm } from './ObligationForm';
import { reasonText } from './reasons';
import './detail.css';

type Props = {
  grantId: string;
  version: number;
  onEdit: (grant: Grant) => void;
  /** Called after a change that other views (the list) need to pick up. */
  onChanged: () => void;
};

type Loaded = { detail: Detail; health?: GrantHealth };
type Panel = 'obligation' | 'link' | null;

/** Detail is required; status is allowed to fail so the grant still shows. */
async function load(grantId: string): Promise<{ data: Loaded; warnings: string[] }> {
  const [detail, health] = await Promise.all([
    request('getGrant', { grantId }),
    request('getGrantStatus', { grantId }).catch(() => undefined),
  ]);
  return {
    data: { detail: detail.data, ...(health ? { health: health.data } : {}) },
    warnings: health?.warnings ?? [],
  };
}

export function GrantDetail({ grantId, version, onEdit, onChanged }: Props): React.JSX.Element {
  const [state, reload] = useAsync(() => load(grantId), [grantId, version]);
  const [panel, setPanel] = useState<Panel>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const locale = useLocale();
  const obligationsId = useId();
  const linksId = useId();

  if (state.status === 'loading') return <Reading />;
  if (state.status === 'error') {
    return (
      <Callout
        tone="error"
        lead={copy.detail.loadFailed}
        action={
          <button type="button" className="button button-tertiary" onClick={reload}>
            {copy.grants.retry}
          </button>
        }
      >
        {state.message}
      </Callout>
    );
  }

  const { detail, health } = state.data;
  const { grant, obligations, links } = detail;
  const { payload } = grant;
  const changed = (): void => {
    setPanel(null);
    reload();
    onChanged();
  };
  const run = async (action: () => Promise<unknown>): Promise<void> => {
    setActionError(null);
    try {
      await action();
      changed();
    } catch (error) {
      setActionError(errorText(error));
    }
  };
  const healthOf = (obligationId: string) =>
    health?.obligations.find((entry) => entry.obligationId === obligationId);
  const titleOf = (obligationId: string): string =>
    obligations.find((obligation) => obligation.obligationId === obligationId)?.payload.title ?? '';
  const days = health?.daysToNextReport ?? null;

  return (
    <>
      <header className="grant-head">
        <p className="label">{payload.funder}</p>
        <h1 className="grant-title">{payload.title}</h1>
        <p className="mono">
          {formatMoney(payload.amountMinor, payload.currency, locale)} ·{' '}
          {copy.detail.period(
            formatDate(payload.periodStart, locale),
            formatDate(payload.periodEnd, locale),
          )}
        </p>
        <div className="head-actions">
          {health ? <StatusMark status={health.health.status} /> : null}
          {grant.status === 'draft' ? (
            <>
              <span className="helper">{copy.grants.draft}</span>
              <button
                type="button"
                className="button button-primary"
                onClick={() => void run(() => request('activateGrant', { grantId }))}
              >
                {copy.detail.activate}
              </button>
            </>
          ) : null}
          {grant.status === 'closed' ? (
            <>
              <span className="helper">{copy.detail.closed}</span>
              <button
                type="button"
                className="button button-secondary"
                onClick={() => void run(() => request('reopenGrant', { grantId }))}
              >
                {copy.detail.reopen}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="button button-tertiary"
              onClick={() => {
                setConfirmClose(true);
              }}
            >
              {copy.detail.close}
            </button>
          )}
          <button
            type="button"
            className="button button-secondary"
            onClick={() => {
              onEdit(grant);
            }}
          >
            {copy.detail.edit}
          </button>
        </div>
        {confirmClose ? (
          <Callout
            tone="warning"
            lead={copy.detail.note}
            action={
              <>
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => {
                    setConfirmClose(false);
                    void run(() => request('closeGrant', { grantId }));
                  }}
                >
                  {copy.detail.closeConfirmYes}
                </button>
                <button
                  type="button"
                  className="button button-tertiary"
                  onClick={() => {
                    setConfirmClose(false);
                  }}
                >
                  {copy.form.cancel}
                </button>
              </>
            }
          >
            {copy.detail.closeConfirm(payload.title)}
          </Callout>
        ) : null}
      </header>

      {actionError ? (
        <Callout tone="error" lead={copy.form.errorLead}>
          {actionError}
        </Callout>
      ) : null}

      <ObligationRail grant={grant} obligations={obligations} health={health} />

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
        {state.warnings.map((warning) => (
          <Callout key={warning} tone="warning" lead={copy.detail.note}>
            {warning}
          </Callout>
        ))}
      </section>

      <section className="stack" aria-labelledby={obligationsId}>
        <h2 id={obligationsId}>{copy.detail.obligationsHeading}</h2>
        {obligations.length === 0 ? (
          <p>{copy.detail.noObligations}</p>
        ) : (
          <div className="table-scroll">
            <table className="ledger" aria-labelledby={obligationsId}>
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
        {panel === 'obligation' ? (
          <ObligationForm
            grantId={grantId}
            onSaved={changed}
            onCancel={() => {
              setPanel(null);
            }}
          />
        ) : (
          <div>
            <button
              type="button"
              className="button button-secondary"
              onClick={() => {
                setPanel('obligation');
              }}
            >
              <PlusIcon />
              {copy.detail.addObligation}
            </button>
          </div>
        )}
      </section>

      <ReportPanel grant={grant} />

      <RelatedContext grantId={grantId} />

      <section className="stack" aria-labelledby={linksId}>
        <h2 id={linksId}>{copy.detail.linksHeading}</h2>
        {links.length === 0 ? (
          <p>{copy.detail.noLinks}</p>
        ) : (
          <div className="table-scroll">
            <table className="ledger" aria-labelledby={linksId}>
              <thead>
                <tr>
                  <th scope="col">{copy.detail.linkColumns.obligation}</th>
                  <th scope="col">{copy.detail.linkColumns.type}</th>
                  <th scope="col">{copy.detail.linkColumns.value}</th>
                  <th scope="col">{copy.detail.linkColumns.action}</th>
                </tr>
              </thead>
              <tbody>
                {links.map((link) => {
                  const reference = link.payload.label ?? link.payload.value;
                  return (
                    <tr key={link.linkId}>
                      <td>{titleOf(link.obligationId)}</td>
                      <td>{copy.linkTypes[link.payload.type]}</td>
                      <td className="mono">{reference}</td>
                      <td>
                        <button
                          type="button"
                          className="button button-tertiary"
                          aria-label={copy.detail.unlinkFor(reference)}
                          onClick={() =>
                            void run(() => request('unlinkWork', { linkId: link.linkId }))
                          }
                        >
                          {copy.detail.unlink}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {panel === 'link' ? (
          <LinkForm
            grantId={grantId}
            obligations={obligations}
            onSaved={changed}
            onCancel={() => {
              setPanel(null);
            }}
          />
        ) : (
          <div className="stack-tight">
            <div>
              <button
                type="button"
                className="button button-secondary"
                disabled={obligations.length === 0}
                onClick={() => {
                  setPanel('link');
                }}
              >
                <PlusIcon />
                {copy.detail.linkWork}
              </button>
            </div>
            {obligations.length === 0 ? (
              <p className="helper">{copy.detail.linkNeedsObligation}</p>
            ) : null}
          </div>
        )}
      </section>
    </>
  );
}
