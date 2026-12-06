import { invoke, router } from '@forge/bridge';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { copy } from '../../copy/en';
import { fail, mockResolvers, ok } from '../../test/bridge';
import { IDS } from '../../test/fixtures';
import { RelatedContext } from './RelatedContext';

vi.mock('@forge/bridge', () => ({ invoke: vi.fn(), router: { open: vi.fn() } }));

const text = copy.related;
const items = [
  { id: 'p1', kind: 'page', title: 'Budget', url: 'https://x/wiki/p1' },
  { id: 'u1', kind: 'person', title: 'Asha Rao' },
  { id: 'i1', kind: 'issue', title: 'PROJ-1 Train coaches', url: 'https://x/PROJ-1' },
];

describe('RelatedContext', () => {
  it('groups items by kind and opens links through the router', async () => {
    mockResolvers({ findRelatedContext: () => ok({ items }) });
    render(<RelatedContext grantId={IDS.grant} />);
    expect(await screen.findByRole('heading', { name: text.groups.page })).toBeTruthy();
    expect(screen.getByText('Asha Rao')).toBeTruthy();
    expect(screen.queryByText(text.incompleteLead)).toBeNull();
    expect(vi.mocked(invoke)).toHaveBeenCalledWith('findRelatedContext', { grantId: IDS.grant });
    await userEvent.click(screen.getByRole('link', { name: text.open('Budget') }));
    expect(router.open).toHaveBeenCalledWith('https://x/wiki/p1');
  });

  it('says the list is possibly incomplete when the server warns', async () => {
    mockResolvers({ findRelatedContext: () => ok({ items }, ['Teamwork Graph is partial.']) });
    render(<RelatedContext grantId={IDS.grant} />);
    expect(await screen.findByText(text.incompleteLead)).toBeTruthy();
    expect(screen.getByText('Budget')).toBeTruthy();
  });

  it('shows an empty state', async () => {
    mockResolvers({ findRelatedContext: () => ok({ items: [] }) });
    render(<RelatedContext grantId={IDS.grant} />);
    expect(await screen.findByText(text.empty)).toBeTruthy();
  });

  it('shows the error and retries', async () => {
    mockResolvers({ findRelatedContext: () => fail('UPSTREAM_FAILED', 'Try again.') });
    render(<RelatedContext grantId={IDS.grant} />);
    expect(await screen.findByText(text.loadFailed)).toBeTruthy();
    mockResolvers({ findRelatedContext: () => ok({ items: [] }) });
    await userEvent.click(screen.getByRole('button', { name: copy.grants.retry }));
    expect(await screen.findByText(text.empty)).toBeTruthy();
  });
});
