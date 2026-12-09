import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { render, screen } from '@testing-library/angular';

import { provideTestTranslations } from '../../../../../testing';
import { GoalMeter } from './goal-meter.component';
import { Goal } from './models/goal.model';

async function renderMeter(goal: Goal, label = 'Portfolio loss ratio target') {
  return render(GoalMeter, {
    inputs: { label, goal },
    providers: [provideTestTranslations(), provideHttpClient(), provideHttpClientTesting()],
  });
}

/** The icon files the meter asked for, in the order it asked (AC-ARCH-05, AD-11). */
function requestedIcons(): string[] {
  const isIcon = (request: HttpRequest<unknown>): boolean =>
    request.url.startsWith('/assets/icons/');
  return TestBed.inject(HttpTestingController)
    .match(isIcon)
    .map((testRequest) => testRequest.request.url);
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

  it('AC-DASH-07 AC-CHART-02 is a meter with its value, minimum, maximum and an accessible name stating its values', async () => {
    await renderMeter(lossRatio);

    const meter = screen.getByRole('meter', {
      name: 'Portfolio loss ratio target: 48.2%, target 55%, -6.8% from target (good)',
    });
    expect(meter.getAttribute('aria-valuenow')).toBe('48.2');
    expect(meter.getAttribute('aria-valuemin')).toBe('0');
    expect(meter.getAttribute('aria-valuemax')).toBe('100');
  });

  it('AC-DASH-07 AC-CHART-02 the accessible name says over when the loss ratio is above target', async () => {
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

  it('AC-CHART-01 draws the bar from segments, with the marker icons from the icon files and no canvas or inline svg', async () => {
    const { container } = await renderMeter(lossRatio);

    expect(container.querySelector('canvas')).toBeNull();
    expect(container.querySelectorAll('[data-segment]')).toHaveLength(3);
    expect(container.querySelectorAll('app-icon')).toHaveLength(2);
    expect(requestedIcons().sort()).toEqual([
      '/assets/icons/marker-down.svg',
      '/assets/icons/marker-up.svg',
    ]);
  });

  it.each([
    ['the amber stretch', 48.2, 'text-text-on-success'],
    ['the green stretch', 20, 'text-text'],
  ])('AC-DASH-06 reads the value in a colour that suits %s', async (_where, actual, colour) => {
    const { container } = await renderMeter({ kind: 'marker', actual, target: 55 });

    expect(container.querySelector('[data-value-label]')?.classList).toContain(colour);
  });
});

describe('GoalMeter, a goal with a target range', () => {
  const retention: Goal = { kind: 'band', actual: 88, targetMin: 85, targetMax: 90 };
  const label = 'Renewal retention';

  it('AC-DASH-06 shows the title, the target range, the actual value and ON TARGET inside the range', async () => {
    await renderMeter(retention, label);

    expect(screen.getByText(label)).toBeTruthy();
    expect(screen.getByText('TG:85-90%')).toBeTruthy();
    expect(screen.getByText('88%')).toBeTruthy();
    expect(screen.getByText('ON TARGET')).toBeTruthy();
  });

  it.each([
    ['at the lower end', 85, 'ON TARGET'],
    ['at the upper end', 90, 'ON TARGET'],
    ['below the range', 84.9, 'BELOW TARGET'],
    ['above the range', 90.1, 'ABOVE TARGET'],
  ])('AC-DASH-06 says %s of the range: %s', async (_where, actual, status) => {
    await renderMeter({ kind: 'band', actual, targetMin: 85, targetMax: 90 }, label);

    expect(screen.getByText(status)).toBeTruthy();
  });

  it('AC-DASH-06 draws red, amber, green for the range, then amber, scaled around the range', async () => {
    const { container } = await renderMeter(retention, label);

    // The scale runs from 18 points below the range to 12 above it: 35 points in all.
    expect(
      [...container.querySelectorAll<HTMLElement>('[data-segment]')].map((segment) =>
        Number.parseFloat(segment.style.width).toFixed(1),
      ),
    ).toEqual(['17.1', '34.3', '14.3', '34.3']);
    expect(segments(container).map((segment) => segment.split(':')[0])).toEqual([
      'danger',
      'warning',
      'success',
      'warning',
    ]);
  });

  it('AC-DASH-06 places the value at its share of the scale and the target label over the range', async () => {
    const { container } = await renderMeter(retention, label);

    const left = (selector: string) =>
      Number.parseFloat(container.querySelector<HTMLElement>(selector)?.style.left ?? '');
    expect(left('[data-value-marker]')).toBeCloseTo(60, 0);
    expect(left('[data-target-marker]')).toBeCloseTo(58.6, 0);
  });

  it('AC-CHART-01 marks the value with one icon and the target range with text only', async () => {
    await renderMeter(retention, label);

    expect(requestedIcons()).toEqual(['/assets/icons/marker-up.svg']);
  });

  it('AC-DASH-07 AC-CHART-02 is a meter from 0 to 100 whose accessible name states the value, the range and the status', async () => {
    await renderMeter(retention, label);

    const meter = screen.getByRole('meter', {
      name: 'Renewal retention: 88%, target 85-90%, on target',
    });
    expect(meter.getAttribute('aria-valuenow')).toBe('88');
    expect(meter.getAttribute('aria-valuemin')).toBe('0');
    expect(meter.getAttribute('aria-valuemax')).toBe('100');
  });

  it('AC-DASH-07 AC-CHART-02 the accessible name says below target', async () => {
    await renderMeter({ kind: 'band', actual: 80, targetMin: 85, targetMax: 90 }, label);

    expect(
      screen.getByRole('meter', { name: 'Renewal retention: 80%, target 85-90%, below target' }),
    ).toBeTruthy();
  });
});

describe('GoalMeter, progress towards a target amount', () => {
  const newBusiness: Goal = { kind: 'progress', actual: 8_080_000, target: 12_000_000 };
  const label = 'New business target';

  it('AC-DASH-06 shows the title, the actual and target amounts and the share of the target reached', async () => {
    await renderMeter(newBusiness, label);

    expect(screen.getByText(label)).toBeTruthy();
    expect(screen.getByText('$8.1M')).toBeTruthy();
    expect(screen.getByText('$12M')).toBeTruthy();
    expect(screen.getByText('67%')).toBeTruthy();
  });

  it.each([
    ['annual GWP', 28_400_000, 42_000_000, '68%'],
    ['a share just under 50', 4_999_999, 10_000_000, '50%'],
    ['a share just over 1', 1_005, 100_000, '1%'],
    ['over the target', 13_200_000, 12_000_000, '110%'],
    ['no target', 5_000, 0, '0%'],
  ])('AC-DASH-06 rounds the share for %s to %s', async (_name, actual, target, text) => {
    await renderMeter({ kind: 'progress', actual, target }, label);

    expect(screen.getByText(text)).toBeTruthy();
  });

  it.each([
    ['the share of the target', 8_080_000, '67%'],
    ['no further than the track when over the target', 13_200_000, '100%'],
  ])('AC-DASH-06 fills the track to %s', async (_what, actual, width) => {
    const { container } = await renderMeter(
      { kind: 'progress', actual, target: 12_000_000 },
      label,
    );

    expect(container.querySelector<HTMLElement>('[data-fill]')?.style.width).toBe(width);
  });

  it('AC-DASH-07 AC-CHART-02 is a meter from 0 to the target whose accessible name states the amounts and the share', async () => {
    await renderMeter(newBusiness, label);

    const meter = screen.getByRole('meter', {
      name: 'New business target: $8.1M of $12M, 67%',
    });
    expect(meter.getAttribute('aria-valuenow')).toBe('8080000');
    expect(meter.getAttribute('aria-valuemin')).toBe('0');
    expect(meter.getAttribute('aria-valuemax')).toBe('12000000');
  });

  it('AC-DASH-07 the meter range grows to the actual amount when it is over the target', async () => {
    await renderMeter({ kind: 'progress', actual: 13_200_000, target: 12_000_000 }, label);

    const meter = screen.getByRole('meter');
    expect(meter.getAttribute('aria-valuenow')).toBe('13200000');
    expect(meter.getAttribute('aria-valuemax')).toBe('13200000');
  });
});
