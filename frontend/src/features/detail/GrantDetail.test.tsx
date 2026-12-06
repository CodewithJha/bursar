import { invoke } from '@forge/bridge';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { copy } from '../../copy/en';
import { fail, mockResolvers, ok } from '../../test/bridge';
import { IDS, makeDetail, makeGrant, makeHealth } from '../../test/fixtures';
import { GrantDetail } from './GrantDetail';

vi.mock('@forge/bridge', () => ({ invoke: vi.fn() }));

const renderDetail = (): {
  onEdit: ReturnType<typeof vi.fn>;
  onChanged: ReturnType<typeof vi.fn>;
} => {
  const props = { onEdit: vi.fn(), onChanged: vi.fn() };
  render(<GrantDetail grantId={IDS.grant} version={0} {...props} />);
  return props;
};

describe('GrantDetail', () => {
  it('shows the grant, its status reasons, obligations and links', async () => {
    mockResolvers({
      getGrant: () => ok(makeDetail()),
      getGrantStatus: () => ok(makeHealth(), ['Jira did not answer for some links.']),
    });
    renderDetail();

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Reading Together 2026' }),
    ).toBeInTheDocument();
    expect(screen.getByText(copy.reasons.blocked_work('2'))).toBeInTheDocument();
    expect(screen.getByText(copy.reasons.behind_schedule('20%'))).toBeInTheDocument();
    expect(screen.getByText('Jira did not answer for some links.')).toBeInTheDocument();

    const obligations = screen.getByRole('table', { name: copy.detail.obligationsHeading });
    const row = within(obligations).getByRole('row', { name: /Train 40 volunteer coaches/ });
    expect(within(row).getByText('3/10')).toBeInTheDocument();
    expect(within(row).getByText(copy.status.at_risk)).toBeInTheDocument();
    expect(
      within(screen.getByRole('table', { name: copy.detail.linksHeading })).getByText('PROJ-1'),
    ).toBeInTheDocument();
  });

  it('keeps the grant visible when status fails', async () => {
    mockResolvers({
      getGrant: () => ok(makeDetail()),
      getGrantStatus: () => fail('UPSTREAM_FAILED', 'Jira did not respond.'),
    });
    renderDetail();
    expect(await screen.findByText(copy.detail.statusFailed)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });

  it('shows an error with a retry when the grant does not load', async () => {
    mockResolvers({ getGrant: () => fail('NOT_FOUND', 'The requested item does not exist.') });
    renderDetail();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The requested item does not exist.',
    );
    expect(screen.getByRole('button', { name: copy.grants.retry })).toBeInTheDocument();
  });

  it('offers activation for a draft and reports the change', async () => {
    const draft = { ...makeDetail(), grant: makeGrant({ status: 'draft' }) };
    mockResolvers({
      getGrant: () => ok(draft),
      getGrantStatus: () => ok(makeHealth()),
      activateGrant: () => ok(makeGrant()),
    });
    const { onChanged } = renderDetail();
    await userEvent.click(await screen.findByRole('button', { name: copy.detail.activate }));
    await waitFor(() => {
      expect(onChanged).toHaveBeenCalled();
    });
    expect(invoke).toHaveBeenCalledWith('activateGrant', { grantId: IDS.grant });
  });

  it('closes a grant only after confirmation', async () => {
    mockResolvers({
      getGrant: () => ok(makeDetail()),
      getGrantStatus: () => ok(makeHealth()),
      closeGrant: () => ok(makeGrant({ status: 'closed' })),
    });
    const { onChanged } = renderDetail();
    await userEvent.click(await screen.findByRole('button', { name: copy.detail.close }));
    expect(invoke).not.toHaveBeenCalledWith('closeGrant', expect.anything());
    await userEvent.click(screen.getByRole('button', { name: copy.form.cancel }));
    expect(screen.queryByText(copy.detail.closeConfirm('Reading Together 2026'))).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: copy.detail.close }));
    await userEvent.click(screen.getByRole('button', { name: copy.detail.closeConfirmYes }));
    await waitFor(() => {
      expect(onChanged).toHaveBeenCalled();
    });
    expect(invoke).toHaveBeenCalledWith('closeGrant', { grantId: IDS.grant });
  });

  it('offers reopen instead of close for a closed grant', async () => {
    mockResolvers({
      getGrant: () => ok({ ...makeDetail(), grant: makeGrant({ status: 'closed' }) }),
      getGrantStatus: () => ok(makeHealth()),
      reopenGrant: () => ok(makeGrant()),
    });
    renderDetail();
    await userEvent.click(await screen.findByRole('button', { name: copy.detail.reopen }));
    expect(screen.queryByRole('button', { name: copy.detail.close })).toBeNull();
    await waitFor(() => {
      expect(invoke).toHaveBeenCalledWith('reopenGrant', { grantId: IDS.grant });
    });
  });

  it('unlinks work and opens the obligation form', async () => {
    mockResolvers({
      getGrant: () => ok(makeDetail()),
      getGrantStatus: () => ok(makeHealth()),
      unlinkWork: () => ok(null),
    });
    renderDetail();
    await userEvent.click(
      await screen.findByRole('button', { name: copy.detail.unlinkFor('PROJ-1') }),
    );
    await waitFor(() => {
      expect(invoke).toHaveBeenCalledWith('unlinkWork', { linkId: IDS.link });
    });
    await userEvent.click(await screen.findByRole('button', { name: copy.detail.addObligation }));
    expect(screen.getByRole('form', { name: copy.form.obligation.heading })).toBeInTheDocument();
  });

  it('explains an empty grant and disables linking', async () => {
    mockResolvers({
      getGrant: () => ok({ grant: makeGrant(), obligations: [], links: [] }),
      getGrantStatus: () => ok(makeHealth({ obligations: [] })),
    });
    renderDetail();
    expect(await screen.findByText(copy.detail.noObligations)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: copy.detail.linkWork })).toBeDisabled();
  });
});
