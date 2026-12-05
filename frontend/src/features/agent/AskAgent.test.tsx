import { rovo } from '@forge/bridge';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { copy } from '../../copy/en';
import { AGENT } from '../../lib/constants';
import { AskAgent } from './AskAgent';

vi.mock('@forge/bridge', () => ({ rovo: { isEnabled: vi.fn(), open: vi.fn() } }));

beforeEach(() => {
  vi.mocked(rovo.open).mockReset().mockResolvedValue();
});

describe('AskAgent', () => {
  it('opens the Bursar Advisor with the starter prompt when Rovo is enabled', async () => {
    vi.mocked(rovo.isEnabled).mockResolvedValue(true);
    render(<AskAgent />);
    await userEvent.click(await screen.findByRole('button', { name: copy.agent.ask }));
    expect(rovo.open).toHaveBeenCalledWith({
      type: 'forge',
      agentKey: AGENT.key,
      agentName: AGENT.name,
      prompt: copy.agent.prompt,
    });
  });

  it('shows nothing when Rovo is disabled', async () => {
    vi.mocked(rovo.isEnabled).mockResolvedValue(false);
    const { container } = render(<AskAgent />);
    await vi.waitFor(() => {
      expect(rovo.isEnabled).toHaveBeenCalled();
    });
    expect(container).toBeEmptyDOMElement();
  });

  it('shows nothing when the Rovo check fails', async () => {
    vi.mocked(rovo.isEnabled).mockRejectedValue(new Error('no bridge'));
    const { container } = render(<AskAgent />);
    await vi.waitFor(() => {
      expect(rovo.isEnabled).toHaveBeenCalled();
    });
    expect(container).toBeEmptyDOMElement();
  });

  it('tells the user when the agent cannot be opened', async () => {
    vi.mocked(rovo.isEnabled).mockResolvedValue(true);
    vi.mocked(rovo.open).mockRejectedValue(new Error('blocked'));
    render(<AskAgent />);
    await userEvent.click(await screen.findByRole('button', { name: copy.agent.ask }));
    expect(await screen.findByRole('alert')).toHaveTextContent(copy.agent.openFailed);
  });
});
