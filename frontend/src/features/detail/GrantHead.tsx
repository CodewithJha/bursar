import { useState } from 'react';
import type { Grant, GrantHealth } from '../../../../src/contracts';
import { copy } from '../../copy/en';
import { Callout } from '../../design/Callout';
import { StatusMark } from '../../design/StatusMark';
import { formatDate, formatMoney } from '../../lib/format';
import { useLocale } from '../../lib/locale';

type Props = {
  grant: Grant;
  health: GrantHealth | undefined;
  onEdit: (grant: Grant) => void;
  onAction: (action: 'activateGrant' | 'reopenGrant' | 'closeGrant') => void;
};

export function GrantHead({ grant, health, onEdit, onAction }: Props): React.JSX.Element {
  const [confirmClose, setConfirmClose] = useState(false);
  const locale = useLocale();
  const { payload } = grant;

  return (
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
              onClick={() => {
                onAction('activateGrant');
              }}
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
              onClick={() => {
                onAction('reopenGrant');
              }}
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
                  onAction('closeGrant');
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
  );
}
