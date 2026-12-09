import { render, screen } from '@testing-library/angular';

import { provideTestTranslations } from '../../../../../testing';
import { GoalMeter } from './goal-meter.component';
import { Goal } from './models/goal.model';

async function renderMeter(goal: Goal, label = 'Portfolio loss ratio target') {
  return render(GoalMeter, {
    inputs: { label, goal },
    providers: [provideTestTranslations()],
  });
}

/** The segments of the bar, left to right, as `tone:width%`. */
function segments(container: Element): string[] {
  return [...container.querySelectorAll<HTMLElement>('[data-segment]')].map(
    (segment) => `${segment.dataset['segment'] ?? ''}:${segment.style.width}`,
  );
}

describe('GoalMeter, a goal with a target marker', () => {
  const lossRatio: Goal = { kind: 'marker', actual: 48.2, target: 55 };

  it('AC-DASH-06 shows the title, the actual value, the target and the delta with GOOD at or below target', async () => {
    await renderMeter(lossRatio);

    expect(screen.getByText('Portfolio loss ratio target')).toBeTruthy();
    expect(screen.getByText('48.2%')).toBeTruthy();
    expect(screen.getByText('TG:55%')).toBeTruthy();
    expect(screen.getByText('-6.8% (GOOD)')).toBeTruthy();
  });

  it('AC-DASH-06 shows a positive delta with its sign and OVER above target', async () => {
    await renderMeter({ kind: 'marker', actual: 58.5, target: 55 });

    expect(screen.getByText('+3.5% (OVER)')).toBeTruthy();
  });

  it('AC-DASH-06 shows 0% (GOOD) when the actual value is exactly the target', async () => {
    await renderMeter({ kind: 'marker', actual: 55, target: 55 });

    expect(screen.getByText('0% (GOOD)')).toBeTruthy();
  });

  it('AC-DASH-06 draws the bar as green up to 35%, amber up to 60% and red above, per DEC-12', async () => {
    const { container } = await renderMeter(lossRatio);

    expect(segments(container)).toEqual(['success:35%', 'warning:25%', 'danger:40%']);
  });

  it('AC-DASH-06 places the target marker and the actual value at their share of the bar', async () => {
    const { container } = await renderMeter(lossRatio);

    expect(container.querySelector<HTMLElement>('[data-target-marker]')?.style.left).toBe('55%');
    expect(container.querySelector<HTMLElement>('[data-value-marker]')?.style.left).toBe('48.2%');
  });

  it('AC-DASH-07 is a meter with its value, minimum, maximum and an accessible name stating its values', async () => {
    await renderMeter(lossRatio);

    const meter = screen.getByRole('meter', {
      name: 'Portfolio loss ratio target: 48.2%, target 55%, -6.8% from target (good)',
    });
    expect(meter.getAttribute('aria-valuenow')).toBe('48.2');
    expect(meter.getAttribute('aria-valuemin')).toBe('0');
    expect(meter.getAttribute('aria-valuemax')).toBe('100');
  });

  it('AC-DASH-07 the accessible name says over when the loss ratio is above target', async () => {
    await renderMeter({ kind: 'marker', actual: 58.5, target: 55 });

    expect(
      screen.getByRole('meter', {
        name: 'Portfolio loss ratio target: 58.5%, target 55%, +3.5% from target (over)',
      }),
    ).toBeTruthy();
  });

  it('AC-DASH-07 keeps the meter value inside its range when the actual value is outside it', async () => {
    await renderMeter({ kind: 'marker', actual: 120, target: 55 });

    expect(screen.getByRole('meter').getAttribute('aria-valuenow')).toBe('100');
  });

  it('AC-CHART-01 draws the bar with HTML and SVG and no canvas', async () => {
    const { container } = await renderMeter(lossRatio);

    expect(container.querySelector('canvas')).toBeNull();
    expect(container.querySelectorAll('svg').length).toBeGreaterThan(0);
  });
});
