import { invoke, router } from '@forge/bridge';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { copy } from '../../copy/en';
import { fail, mockResolvers, ok } from '../../test/bridge';
import { IDS, makeGrant } from '../../test/fixtures';
import { ReportPanel } from './ReportPanel';

vi.mock('@forge/bridge', () => ({ invoke: vi.fn(), router: { open: vi.fn() } }));

const text = copy.report;
const withSource = makeGrant({
  payload: { ...makeGrant().payload, sourcePageId: '555' },
});
const pack = (patch: object = {}) => ({
  pack: {
    period: { start: '2026-01-01', end: '2026-12-31' },
    items: [
      {
        obligationId: IDS.obligation,
        title: 'Train coaches',
        kind: 'deliverable',
        target: 3,
        unit: 'coaches',
        completed: [{ key: 'PROJ-1', summary: 'Run session' }],
      },
    ],
    gaps: [{ obligationId: IDS.obligation, title: 'Train coaches', completed: 1, target: 3 }],
    allowedKeys: ['PROJ-1'],
  },
  truncated: false,
  unavailableLinks: 0,
  ...patch,
});
const run = {
  reportRunId: IDS.link,
  grantId: IDS.grant,
  createdAt: '2026-07-02T00:00:00.000Z',
  schemaVersion: 1,
  payload: {
    periodStart: '2026-01-01',
    periodEnd: '2026-12-31',
    status: 'published',
    confluencePageId: '9001',
    confluenceUrl: 'https://example.atlassian.net/wiki/pages/9001',
    citationCount: 1,
    gapsCount: 1,
  },
};
const build = (): Promise<void> =>
  userEvent.click(screen.getByRole('button', { name: text.build }));

describe('ReportPanel', () => {
  it('builds a pack for the grant period and shows items, issues and gaps', async () => {
    mockResolvers({ buildReportPack: () => ok(pack()) });
    render(<ReportPanel grant={withSource} />);
    await build();
    const table = await screen.findByRole('table', { name: text.previewHeading });
    expect(within(table).getByText('PROJ-1')).toBeInTheDocument();
    expect(screen.getByText(text.gap('Train coaches', 1, 3))).toBeInTheDocument();
    expect(invoke).toHaveBeenCalledWith('buildReportPack', {
      grantId: IDS.grant,
      periodStart: '2026-01-01',
      periodEnd: '2026-12-31',
    });
  });

  it('rejects a period that ends before it starts without calling the backend', async () => {
    mockResolvers({});
    vi.mocked(invoke).mockClear();
    render(<ReportPanel grant={withSource} />);
    fireEvent.change(screen.getByLabelText(text.periodEnd), { target: { value: '2025-01-01' } });
    await build();
    expect(screen.getByText(copy.form.invalid.periodEnd)).toBeInTheDocument();
    expect(invoke).not.toHaveBeenCalled();
  });

  it('shows warnings for incomplete Jira data and the empty state', async () => {
    mockResolvers({
      buildReportPack: () =>
        ok(pack({ truncated: true, pack: { ...pack().pack, items: [], gaps: [] } }), [
          'Cut short.',
        ]),
    });
    render(<ReportPanel grant={withSource} />);
    await build();
    expect(await screen.findByText('Cut short.')).toBeInTheDocument();
    expect(screen.getByText(text.noItems)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: text.publish })).toBeNull();
  });

  it('publishes and opens the new page', async () => {
    mockResolvers({
      buildReportPack: () => ok(pack()),
      publishReport: () => ok({ status: 'published', reportRun: run }),
    });
    render(<ReportPanel grant={withSource} />);
    await build();
    await userEvent.click(await screen.findByRole('button', { name: text.publish }));
    await userEvent.click(await screen.findByRole('link', { name: text.openPage }));
    expect(router.open).toHaveBeenCalledWith('https://example.atlassian.net/wiki/pages/9001');
    expect(screen.getByRole('status')).toHaveTextContent(text.published(1, 1));
  });

  it('lists the offending sentences when the report is rejected', async () => {
    mockResolvers({
      buildReportPack: () => ok(pack()),
      publishReport: () =>
        ok({
          status: 'rejected',
          rejected: [
            { sentence: 'Reached 90 pupils.', reason: 'missing_citation', unknownKeys: [] },
          ],
        }),
    });
    render(<ReportPanel grant={withSource} />);
    await build();
    await userEvent.click(await screen.findByRole('button', { name: text.publish }));
    expect(await screen.findByText('Reached 90 pupils.')).toBeInTheDocument();
  });

  it('explains why a grant without an award-letter page cannot publish', async () => {
    mockResolvers({ buildReportPack: () => ok(pack()) });
    render(<ReportPanel grant={makeGrant()} />);
    await build();
    expect(await screen.findByText(text.needsSourcePage)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: text.publish })).toBeNull();
  });

  it('shows the error when building fails and lets the user retry', async () => {
    mockResolvers({ buildReportPack: () => fail('UPSTREAM_FAILED', 'Jira did not respond.') });
    render(<ReportPanel grant={withSource} />);
    await build();
    expect(await screen.findByRole('alert')).toHaveTextContent('Jira did not respond.');
    await waitFor(() => {
      expect(screen.getByRole('button', { name: text.build })).toBeEnabled();
    });
  });
});
