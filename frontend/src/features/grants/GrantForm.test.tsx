import { invoke } from '@forge/bridge';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { copy } from '../../copy/en';
import { fail, mockResolvers, ok } from '../../test/bridge';
import { makeGrant } from '../../test/fixtures';
import { GrantForm } from './GrantForm';

vi.mock('@forge/bridge', () => ({ invoke: vi.fn() }));
const labels = copy.form.grant;

function fill(): void {
  fireEvent.change(screen.getByLabelText(labels.funder), {
    target: { value: 'Riverside Foundation' },
  });
  fireEvent.change(screen.getByLabelText(labels.title), { target: { value: 'Reading Together' } });
  fireEvent.change(screen.getByLabelText(labels.amountMinor), { target: { value: '50000' } });
  fireEvent.change(screen.getByLabelText(labels.currency), { target: { value: 'gbp' } });
  fireEvent.change(screen.getByLabelText(labels.periodStart), { target: { value: '2026-01-01' } });
  fireEvent.change(screen.getByLabelText(labels.periodEnd), { target: { value: '2026-12-31' } });
}

describe('GrantForm', () => {
  it('shows an error under every invalid field and sends nothing', async () => {
    mockResolvers({});
    render(<GrantForm onSaved={vi.fn()} onCancel={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: copy.form.save }));

    for (const message of [
      copy.form.invalid.funder,
      copy.form.invalid.title,
      copy.form.invalid.amountMinor,
      copy.form.invalid.currency,
      copy.form.invalid.periodStart,
    ]) {
      expect(screen.getByText(message)).toBeInTheDocument();
    }
    const funder = screen.getByLabelText(labels.funder);
    expect(funder).toHaveAttribute('aria-invalid', 'true');
    expect(funder).toHaveAccessibleDescription(copy.form.invalid.funder);
    expect(funder).toHaveFocus();
    expect(invoke).not.toHaveBeenCalled();
  });

  it('rejects an end date before the start date', async () => {
    mockResolvers({});
    render(<GrantForm onSaved={vi.fn()} onCancel={vi.fn()} />);
    fill();
    fireEvent.change(screen.getByLabelText(labels.periodEnd), { target: { value: '2025-12-31' } });
    await userEvent.click(screen.getByRole('button', { name: copy.form.save }));
    expect(screen.getByText(copy.form.invalid.periodEnd)).toBeInTheDocument();
    expect(invoke).not.toHaveBeenCalled();
  });

  it('saves valid input in minor units and reports the saved grant', async () => {
    const grant = makeGrant();
    mockResolvers({ saveGrant: () => ok(grant) });
    const onSaved = vi.fn();
    render(<GrantForm onSaved={onSaved} onCancel={vi.fn()} />);
    fill();
    await userEvent.click(screen.getByRole('button', { name: copy.form.save }));

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith(grant);
    });
    expect(invoke).toHaveBeenCalledWith('saveGrant', {
      funder: 'Riverside Foundation',
      title: 'Reading Together',
      amountMinor: 5_000_000,
      currency: 'GBP',
      periodStart: '2026-01-01',
      periodEnd: '2026-12-31',
    });
  });

  it('sends the award-letter page id when given and keeps it when editing', async () => {
    const grant = makeGrant({ payload: { ...makeGrant().payload, sourcePageId: '555' } });
    mockResolvers({ saveGrant: () => ok(grant) });
    const { unmount } = render(<GrantForm onSaved={vi.fn()} onCancel={vi.fn()} />);
    fill();
    fireEvent.change(screen.getByLabelText(labels.sourcePageId), { target: { value: '777' } });
    await userEvent.click(screen.getByRole('button', { name: copy.form.save }));
    await waitFor(() => {
      expect(invoke).toHaveBeenCalledWith(
        'saveGrant',
        expect.objectContaining({ sourcePageId: '777' }),
      );
    });
    unmount();
    render(<GrantForm grant={grant} onSaved={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByLabelText(labels.sourcePageId)).toHaveValue('555');
  });

  it('prefills an existing grant and keeps its id', async () => {
    const grant = makeGrant();
    mockResolvers({ saveGrant: () => ok(grant) });
    render(<GrantForm grant={grant} onSaved={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByLabelText(labels.amountMinor)).toHaveValue('50000');
    await userEvent.click(screen.getByRole('button', { name: copy.form.save }));
    await waitFor(() => {
      expect(invoke).toHaveBeenCalledWith(
        'saveGrant',
        expect.objectContaining({ grantId: grant.grantId, amountMinor: 5_000_000 }),
      );
    });
  });

  it('shows the server error and its field errors', async () => {
    mockResolvers({
      saveGrant: () => fail('VALIDATION_FAILED', 'Some of the input is not valid.', ['title']),
    });
    render(<GrantForm onSaved={vi.fn()} onCancel={vi.fn()} />);
    fill();
    await userEvent.click(screen.getByRole('button', { name: copy.form.save }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Some of the input is not valid.');
    expect(screen.getByText(copy.form.invalid.title)).toBeInTheDocument();
  });

  it('cancels without saving', async () => {
    const onCancel = vi.fn();
    render(<GrantForm onSaved={vi.fn()} onCancel={onCancel} />);
    await userEvent.click(screen.getByRole('button', { name: copy.form.cancel }));
    expect(onCancel).toHaveBeenCalled();
  });
});
