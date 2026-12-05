import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { copy } from '../copy/en';
import { StatusMark, type HealthStatus } from './StatusMark';

const statuses = Object.keys(copy.status) as HealthStatus[];

describe('StatusMark', () => {
  it.each(statuses)('shows the label for %s', (status) => {
    render(<StatusMark status={status} />);
    expect(screen.getByText(copy.status[status])).toBeInTheDocument();
  });

  it('draws a different shape for every status', () => {
    const shapes = statuses.map((status) => {
      const { container, unmount } = render(<StatusMark status={status} />);
      const shape = container.querySelector('svg')?.innerHTML;
      unmount();
      return shape;
    });
    expect(new Set(shapes).size).toBe(statuses.length);
  });
});
