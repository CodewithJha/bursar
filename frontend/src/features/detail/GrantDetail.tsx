import { useState } from 'react';
import type { Grant, GrantDetail as Detail, GrantHealth } from '../../../../src/contracts';
import { copy } from '../../copy/en';
import { Callout } from '../../design/Callout';
import { Reading } from '../../design/Reading';
import { request } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { useAsync } from '../../lib/useAsync';
import { ObligationRail } from '../../three/ObligationRail';
import { RelatedContext } from '../context/RelatedContext';
import { ReportPanel } from '../report/ReportPanel';
import { GrantHead } from './GrantHead';
import { LinksSection } from './LinksSection';
import { ObligationsSection } from './ObligationsSection';
import { StatusSection } from './StatusSection';
import './detail.css';

type Props = {
  grantId: string;
  version: number;
  onEdit: (grant: Grant) => void;
  /** Called after a change that other views (the list) need to pick up. */
  onChanged: () => void;
};

type Loaded = { detail: Detail; health?: GrantHealth };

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
  const [actionError, setActionError] = useState<string | null>(null);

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
  const changed = (): void => {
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

  return (
    <>
      <GrantHead
        grant={grant}
        health={health}
        onEdit={onEdit}
        onAction={(name) => void run(() => request(name, { grantId }))}
      />

      {actionError ? (
        <Callout tone="error" lead={copy.form.errorLead}>
          {actionError}
        </Callout>
      ) : null}

      <ObligationRail grant={grant} obligations={obligations} health={health} />
      <StatusSection health={health} warnings={state.warnings} />
      <ObligationsSection
        grantId={grantId}
        obligations={obligations}
        health={health}
        onChanged={changed}
      />
      <ReportPanel grant={grant} />
      <RelatedContext grantId={grantId} />
      <LinksSection
        grantId={grantId}
        obligations={obligations}
        links={links}
        onChanged={changed}
        onUnlink={(linkId) => void run(() => request('unlinkWork', { linkId }))}
      />
    </>
  );
}
