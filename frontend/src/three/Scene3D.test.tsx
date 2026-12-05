import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { sealParts } from './models';
import { Scene3D } from './Scene3D';

describe('Scene3D without WebGL', () => {
  it('draws the CSS version, hidden from assistive tech, beside its text equivalent', () => {
    const { container } = render(
      <Scene3D
        parts={sealParts(2, false)}
        size={{ width: 160, height: 160 }}
        caption="Two gaps."
      />,
    );
    const stage = container.querySelector('.scene-stage');
    expect(stage?.getAttribute('aria-hidden')).toBe('true');
    expect(stage?.getAttribute('data-renderer')).toBe('css');
    expect(container.querySelectorAll('.c3-part').length).toBeGreaterThan(2);
    expect(screen.getByText('Two gaps.')).toBeTruthy();
  });
});
