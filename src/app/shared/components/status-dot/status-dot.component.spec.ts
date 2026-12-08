import { render } from '@testing-library/angular';

import { StatusDotColor } from './models/status-dot.model';
import { StatusDot } from './status-dot.component';

const EXPECTED_CLASS: Record<StatusDotColor, string> = {
  primary: 'bg-primary',
  'primary-strong': 'bg-primary-strong',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
};

describe('StatusDot', () => {
  it.each(Object.entries(EXPECTED_CLASS))(
    'the %s colour role paints the dot with %s',
    async (color, utility) => {
      const { container } = await render(StatusDot, {
        inputs: { color: color as StatusDotColor },
      });
      const dot = container.querySelector('[data-dot]');
      expect(dot?.classList.contains(utility)).toBe(true);
    },
  );

  it('the dot is hidden from assistive technology, as the status text carries the meaning', async () => {
    const { container } = await render(StatusDot, { inputs: { color: 'success' } });
    expect(container.querySelector('[data-dot]')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('the dot follows a change of colour role', async () => {
    const { container, rerender } = await render(StatusDot, { inputs: { color: 'primary' } });
    await rerender({ inputs: { color: 'warning' } });
    const dot = container.querySelector('[data-dot]');
    expect(dot?.classList.contains('bg-warning')).toBe(true);
    expect(dot?.classList.contains('bg-primary')).toBe(false);
  });
});
