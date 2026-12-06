import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { copy } from '../copy/en';
import { fail, mockResolvers, ok } from '../test/bridge';
import { IDS, makeDetail, makeGrant, makeHealth } from '../test/fixtures';
import { App } from './App';

vi.mock('@forge/bridge', () => ({
  invoke: vi.fn(),
  view: {
    getContext: vi.fn().mockRejectedValue(new Error('outside Jira')),
    theme: { enable: vi.fn() },
  },
}));

const page = (items: unknown[]): unknown => ok({ items, skipped: 0 });

describe('App', () => {
  it('shows the onboarding empty state when there are no grants', async () => {
    mockResolvers({ listGrants: () => page([]) });
    render(<App />);
    expect(
      await screen.findByRole('heading', { level: 1, name: copy.onboarding.heading }),
    ).toBeInTheDocument();
    await userEvent.click(
      within(screen.getByRole('main')).getByRole('button', { name: copy.grants.add }),
    );
    expect(screen.getByRole('form', { name: copy.form.grant.newHeading })).toBeInTheDocument();
  });

  it('loads sample grants after a confirm, and says so when they already exist', async () => {
    let created = 4;
    const loaded: unknown[] = [];
    mockResolvers({
      listGrants: () => page(loaded.length ? [makeGrant()] : []),
      loadSampleGrants: () => {
        loaded.push(1);
        const result = ok({ created });
        created = 0;
        return result;
      },
      getGrant: () => ok(makeDetail()),
      getGrantStatus: () => ok(makeHealth()),
    });
    render(<App />);
    await screen.findByRole('heading', { level: 1, name: copy.onboarding.heading });
    const open = (): Promise<void> =>
      userEvent.click(
        screen.getAllByRole('button', { name: copy.grants.sample.load })[0] as HTMLElement,
      );
    await open();
    await userEvent.click(screen.getByRole('button', { name: copy.grants.sample.confirmYes }));
    expect(
      await screen.findAllByRole('button', { name: /^Reading Together 2026/ }),
    ).not.toHaveLength(0);
    await open();
    await userEvent.click(screen.getByRole('button', { name: copy.grants.sample.confirmYes }));
    expect(await screen.findAllByText(copy.grants.sample.alreadyLoaded)).not.toHaveLength(0);
  });

  it('shows a skeleton, not a blank page, while the first list loads', () => {
    mockResolvers({ listGrants: () => page([]) });
    const { container } = render(<App />);
    expect(container.querySelectorAll('.skeleton-line').length).toBeGreaterThan(0);
  });

  it('shows an error with retry when the list fails', async () => {
    mockResolvers({
      listGrants: () =>
        fail('STORAGE_FAILED', 'Bursar could not read or write its data. Try again.'),
    });
    render(<App />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Bursar could not read or write its data.',
    );
    expect(screen.getByRole('button', { name: copy.grants.retry })).toBeInTheDocument();
  });

  it('shows closed grants only under the Closed filter', async () => {
    const closed = makeGrant({
      grantId: IDS.grant2,
      status: 'closed',
      payload: { ...makeGrant().payload, title: 'Winter Reading 2024' },
    });
    const asked: string[] = [];
    mockResolvers({
      listGrants: (payload) => {
        const { status } = payload as { status: string };
        asked.push(status);
        return page(status === 'closed' ? [closed] : status === 'active' ? [makeGrant()] : []);
      },
      getGrant: () => ok(makeDetail()),
      getGrantStatus: () => ok(makeHealth()),
    });
    render(<App />);
    await screen.findByRole('button', { name: /^Reading Together 2026/ });
    expect([...asked].sort()).toEqual(['active', 'draft']);
    expect(screen.queryByText('Winter Reading 2024')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: copy.grants.filters.closed }));
    expect(await screen.findByRole('button', { name: /^Winter Reading 2024/ })).toBeInTheDocument();
    expect(asked.at(-1)).toBe('closed');
    expect(
      screen.queryByRole('button', { name: /^Reading Together 2026/ }),
    ).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: copy.grants.filters.open }));
    expect(
      await screen.findByRole('button', { name: /^Reading Together 2026/ }),
    ).toBeInTheDocument();
  });

  it('lists grants with status, opens the first and selects another on click', async () => {
    const other = makeGrant({
      grantId: '1b4e28ba-2fa1-4d3b-a3f5-9e4d5c6b7a80',
      payload: {
        ...makeGrant().payload,
        title: 'Summer Reading Camp',
        health: { status: 'on_track', reasons: [], computedAt: '2026-05-01T09:00:00.000Z' },
      },
    });
    const statusCalls: string[] = [];
    mockResolvers({
      listGrants: (payload) =>
        page((payload as { status: string }).status === 'active' ? [makeGrant()] : [other]),
      getGrant: (payload) => {
        const detail = makeDetail();
        const id = (payload as { grantId: string }).grantId;
        return ok(id === other.grantId ? { ...detail, grant: other } : detail);
      },
      getGrantStatus: (payload) => {
        statusCalls.push((payload as { grantId: string }).grantId);
        return ok(makeHealth());
      },
    });
    render(<App />);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Reading Together 2026' }),
    ).toBeInTheDocument();
    const rail = screen.getByRole('navigation', { name: copy.shell.railLabel });
    expect(await screen.findByText(copy.status.on_track)).toBeInTheDocument();
    expect(screen.getByText(copy.grants.notChecked)).toBeInTheDocument();
    expect(statusCalls).toEqual([IDS.grant]);

    await userEvent.click(
      screen.getByRole('button', { name: copy.grants.refreshFor('Reading Together 2026') }),
    );
    expect(await screen.findAllByText(copy.status.at_risk)).not.toHaveLength(0);
    expect(screen.queryByText(copy.grants.notChecked)).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: /^Summer Reading Camp/ }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Summer Reading Camp' }),
    ).toBeInTheDocument();
    expect(rail).toContainElement(screen.getByRole('button', { name: /^Summer Reading Camp/ }));
  });
});
