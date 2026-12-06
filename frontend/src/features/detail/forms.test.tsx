import { invoke } from '@forge/bridge';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { copy } from '../../copy/en';
import { mockResolvers, ok } from '../../test/bridge';
import { IDS, makeDetail } from '../../test/fixtures';
import { LinkForm } from './LinkForm';
import { ObligationForm } from './ObligationForm';

vi.mock('@forge/bridge', () => ({ invoke: vi.fn() }));
const save = (): Promise<void> =>
  userEvent.click(screen.getByRole('button', { name: copy.form.save }));

describe('ObligationForm', () => {
  it('requires a title', async () => {
    mockResolvers({});
    render(<ObligationForm grantId={IDS.grant} onSaved={vi.fn()} onCancel={vi.fn()} />);
    await save();
    expect(screen.getByText(copy.form.invalid.title)).toBeInTheDocument();
    expect(invoke).not.toHaveBeenCalled();
  });

  it('saves a report with a due date and a numeric target', async () => {
    mockResolvers({ saveObligation: () => ok(makeDetail().obligations[0]) });
    const onSaved = vi.fn();
    render(<ObligationForm grantId={IDS.grant} onSaved={onSaved} onCancel={vi.fn()} />);
    const labels = copy.form.obligation;
    await userEvent.selectOptions(screen.getByLabelText(labels.kind), 'report');
    await userEvent.type(screen.getByLabelText(labels.title), 'Interim report');
    fireEvent.change(screen.getByLabelText(labels.dueDate), { target: { value: '2026-06-30' } });
    await userEvent.type(screen.getByLabelText(labels.target), '4');
    await save();
    await waitFor(() => {
      expect(onSaved).toHaveBeenCalled();
    });
    expect(invoke).toHaveBeenCalledWith('saveObligation', {
      kind: 'report',
      title: 'Interim report',
      dueDate: '2026-06-30',
      target: 4,
      grantId: IDS.grant,
    });
  });
});

describe('LinkForm', () => {
  const { obligations } = makeDetail();
  const labels = copy.form.link;

  it('rejects an issue link that is not a key', async () => {
    mockResolvers({});
    render(
      <LinkForm
        grantId={IDS.grant}
        obligations={obligations}
        onSaved={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    await userEvent.type(screen.getByLabelText(labels.value), 'not a key');
    await save();
    expect(screen.getByText(copy.form.invalid.value)).toBeInTheDocument();
    expect(invoke).not.toHaveBeenCalled();
  });

  it('links a JQL query to the chosen obligation', async () => {
    mockResolvers({ linkWork: () => ok(makeDetail().links[0]) });
    const onSaved = vi.fn();
    render(
      <LinkForm
        grantId={IDS.grant}
        obligations={obligations}
        onSaved={onSaved}
        onCancel={vi.fn()}
      />,
    );
    await userEvent.selectOptions(screen.getByLabelText(labels.type), 'jql');
    await userEvent.type(screen.getByLabelText(labels.value), 'project = PROJ');
    await save();
    await waitFor(() => {
      expect(onSaved).toHaveBeenCalled();
    });
    expect(invoke).toHaveBeenCalledWith('linkWork', {
      obligationId: IDS.obligation,
      type: 'jql',
      value: 'project = PROJ',
      grantId: IDS.grant,
    });
  });
});
