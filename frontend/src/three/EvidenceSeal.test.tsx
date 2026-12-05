import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EvidenceSeal } from './EvidenceSeal';

describe('EvidenceSeal', () => {
  it('says the gap count and publish state in words', () => {
    const { rerender } = render(<EvidenceSeal gaps={2} published={false} />);
    expect(screen.getByText('2 evidence gaps. Not published yet.')).toBeTruthy();
    rerender(<EvidenceSeal gaps={2} published />);
    expect(screen.getByText('2 evidence gaps. Published.')).toBeTruthy();
  });
});
