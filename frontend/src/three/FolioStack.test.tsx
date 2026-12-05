import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeGrant } from '../test/fixtures';
import { FolioStack } from './FolioStack';

describe('FolioStack', () => {
  it('selects a grant by clicking its slab and describes the stack in words', async () => {
    const onSelect = vi.fn();
    const grant = makeGrant();
    const { container } = render(<FolioStack grants={[grant]} onSelect={onSelect} />);
    await userEvent.click(
      container.querySelector('.c3-part[class*="c3-part"]:nth-child(2)') as Element,
    );
    expect(onSelect).toHaveBeenCalledWith(grant.grantId);
    expect(screen.getByText(/1 active grants, 0 at risk or overdue/)).toBeTruthy();
  });

  it('draws nothing when no grant is active', () => {
    const { container } = render(
      <FolioStack grants={[makeGrant({ status: 'draft' })]} onSelect={vi.fn()} />,
    );
    expect(container.firstChild).toBeNull();
  });
});
