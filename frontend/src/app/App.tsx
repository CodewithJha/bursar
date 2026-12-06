import { useEffect, useState } from 'react';
import type { Grant } from '../../../src/contracts';
import { copy } from '../copy/en';
import { Callout } from '../design/Callout';
import { Skeleton } from '../design/Skeleton';
import { GrantDetail } from '../features/detail/GrantDetail';
import { GrantForm } from '../features/grants/GrantForm';
import { GrantList } from '../features/grants/GrantList';
import { Onboarding } from '../features/onboarding/Onboarding';
import { request } from '../lib/api';
import {
  DEFAULT_FILTER,
  DEFAULT_LOCALE,
  GRANT_FILTERS,
  LIST_LIMIT,
  SKELETON_ROWS,
  type GrantFilter,
} from '../lib/constants';
import { LocaleContext, loadLocale } from '../lib/locale';
import { initTheme } from '../lib/theme';
import { useAsync } from '../lib/useAsync';
import { Shell } from './Shell';

async function loadGrants(filter: GrantFilter): Promise<{ data: Grant[]; warnings: string[] }> {
  const pages = await Promise.all(
    GRANT_FILTERS[filter].map((status) => request('listGrants', { status, limit: LIST_LIMIT })),
  );
  return {
    data: pages.flatMap((page) => page.data.items),
    warnings: pages.flatMap((page) => page.warnings),
  };
}

type Editing = Grant | 'new' | null;

export function App(): React.JSX.Element {
  const [locale, setLocale] = useState(DEFAULT_LOCALE);
  const [version, setVersion] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing>(null);
  const [filter, setFilter] = useState<GrantFilter>(DEFAULT_FILTER);
  const [grants, reloadGrants] = useAsync(() => loadGrants(filter), [version, filter]);

  useEffect(() => {
    void initTheme();
    void loadLocale().then(setLocale);
  }, []);

  useEffect(() => {
    if (grants.status === 'ready' && selectedId === null) {
      setSelectedId(grants.data[0]?.grantId ?? null);
    }
  }, [grants, selectedId]);

  const refresh = (): void => {
    setVersion((current) => current + 1);
  };
  const saved = (grant: Grant): void => {
    setSelectedId(grant.grantId);
    setEditing(null);
    refresh();
  };
  const list = grants.status === 'ready' ? grants.data : [];

  const rail =
    grants.status === 'loading' ? (
      <Skeleton rows={SKELETON_ROWS.rail} />
    ) : grants.status === 'error' ? (
      <Callout
        tone="error"
        lead={copy.grants.loadFailed}
        action={
          <button type="button" className="button button-tertiary" onClick={reloadGrants}>
            {copy.grants.retry}
          </button>
        }
      >
        {grants.message}
      </Callout>
    ) : (
      <GrantList
        grants={list}
        filter={filter}
        onFilter={setFilter}
        selectedId={selectedId}
        onSelect={(id) => {
          setSelectedId(id);
          setEditing(null);
        }}
        onAdd={() => {
          setEditing('new');
        }}
        onSampleLoaded={refresh}
      />
    );

  const closeForm = (): void => {
    setEditing(null);
  };
  let detail: React.ReactNode = <Skeleton rows={SKELETON_ROWS.detail} />;
  if (editing !== null) {
    detail = (
      <GrantForm
        grant={editing === 'new' ? undefined : editing}
        onSaved={saved}
        onCancel={closeForm}
      />
    );
  } else if (grants.status === 'ready') {
    detail = selectedId ? (
      <GrantDetail grantId={selectedId} version={version} onEdit={setEditing} onChanged={refresh} />
    ) : (
      <Onboarding
        onAdd={() => {
          setEditing('new');
        }}
        onSampleLoaded={refresh}
      />
    );
  }

  return (
    <LocaleContext.Provider value={locale}>
      <Shell rail={rail}>{detail}</Shell>
    </LocaleContext.Provider>
  );
}
