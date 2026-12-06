import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { copy } from '../copy/en';
import { Skeleton } from './Skeleton';

describe('Skeleton', () => {
  it('announces loading once and draws one line per row', () => {
    const { container } = render(<Skeleton rows={3} />);
    expect(screen.getByRole('status')).toHaveTextContent(copy.shell.loading);
    expect(container.querySelectorAll('.skeleton-line')).toHaveLength(3);
  });
});
