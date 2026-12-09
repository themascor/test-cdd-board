import { render, screen } from '@testing-library/angular';

import { WinnabilityChip } from './winnability-chip.component';

describe('WinnabilityChip', () => {
  it.each(['Very Strong', 'Strong', 'Medium', 'Weak'])(
    'DEC-15 shows the level name %s as text',
    async (level) => {
      await render(WinnabilityChip, { inputs: { level } });
      screen.getByText(level);
    },
  );

  it('DEC-15 draws four dots for every level, all hidden from assistive technology', async () => {
    const { container } = await render(WinnabilityChip, { inputs: { level: 'Medium' } });
    const dots = container.querySelectorAll('[data-dot]');
    expect(dots).toHaveLength(4);
    dots.forEach((dot) => {
      expect(dot.getAttribute('aria-hidden')).toBe('true');
    });
  });

  it('DEC-15 leaves only the level name in the accessible text', async () => {
    const { container } = await render(WinnabilityChip, { inputs: { level: 'Strong' } });
    expect(container.textContent.trim()).toBe('Strong');
  });

  it('DEC-15 follows a change of level', async () => {
    const { rerender } = await render(WinnabilityChip, { inputs: { level: 'Strong' } });
    await rerender({ inputs: { level: 'Weak' } });
    screen.getByText('Weak');
    expect(screen.queryByText('Strong')).toBeNull();
  });
});
