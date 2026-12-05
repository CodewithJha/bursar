import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { mockResolvers, ok } from '../test/bridge';
import { makeGrant } from '../test/fixtures';
import { todayIso } from '../lib/format';
import { FolioStack } from './FolioStack';

vi.mock('@forge/bridge', () => ({ invoke: vi.fn() }));

const config = (reportLeadDays: number): unknown =>
  ok({ featureTwg: true, featureScheduler: true, featureDemoSeed: false, reportLeadDays });
const MS_PER_DAY = 86_400_000;

describe('FolioStack', () => {
  it('selects a grant by clicking its slab and describes the stack in words', async () => {
    mockResolvers({ getPublicConfig: () => config(14) });
    const onSelect = vi.fn();
    const grant = makeGrant();
    const { container } = render(<FolioStack grants={[grant]} onSelect={onSelect} />);
    await screen.findByText(/1 active and 0 draft grants, 0 at risk or overdue/);
    await userEvent.click(
      container.querySelector('.c3-part[class*="c3-part"]:nth-child(2)') as Element,
    );
    expect(onSelect).toHaveBeenCalledWith(grant.grantId);
  });

  it('draws a draft grant too and counts it apart from the active ones', async () => {
    mockResolvers({ getPublicConfig: () => config(14) });
    const { container } = render(
      <FolioStack grants={[makeGrant({ status: 'draft' })]} onSelect={vi.fn()} />,
    );
    await screen.findByText(/0 active and 1 draft grants/);
    expect(container.querySelector('.c3-part')).not.toBeNull();
  });

  it('draws nothing when every grant is closed', () => {
    mockResolvers({ getPublicConfig: () => config(14) });
    const { container } = render(
      <FolioStack grants={[makeGrant({ status: 'closed' })]} onSelect={vi.fn()} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('tabs a report only within the lead time the server reports', async () => {
    const due = new Date(Date.parse(todayIso()) + 20 * MS_PER_DAY).toISOString().slice(0, 10);
    const grant = makeGrant({ nextReportDue: due });
    const partCount = async (days: number): Promise<number> => {
      mockResolvers({ getPublicConfig: () => config(days) });
      const { container, unmount } = render(<FolioStack grants={[grant]} onSelect={vi.fn()} />);
      await screen.findByText(/1 active and 0 draft grants/);
      const count = container.querySelectorAll('.c3-part').length;
      unmount();
      return count;
    };
    expect(await partCount(30)).toBe((await partCount(14)) + 1);
  });
});
