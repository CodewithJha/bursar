import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { makeDetail, makeGrant } from '../test/fixtures';
import { ObligationRail } from './ObligationRail';

vi.mock('@forge/bridge', () => ({ invoke: vi.fn() }));

describe('ObligationRail', () => {
  it('still draws the period track when no obligation has a due date', () => {
    const obligations = makeDetail().obligations.map((o) => ({ ...o, dueDate: undefined }));
    const { container } = render(
      <ObligationRail grant={makeGrant()} obligations={obligations} health={undefined} />,
    );
    expect(container.querySelector('.c3-part')).not.toBeNull();
    expect(screen.getByText(/0 obligations with a due date, 1 without one/)).toBeTruthy();
  });

  it('does not mention undated obligations when all are dated', () => {
    render(
      <ObligationRail
        grant={makeGrant()}
        obligations={makeDetail().obligations}
        health={undefined}
      />,
    );
    expect(screen.getByText(/1 obligations with a due date, 0 at risk/)).toBeTruthy();
  });
});
