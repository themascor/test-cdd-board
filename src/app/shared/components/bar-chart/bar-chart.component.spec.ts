import { render, screen } from '@testing-library/angular';

import { BarChart } from './bar-chart.component';
import type { BarDatum } from './models/bar-chart.model';

function bar(id: string, label: string, value: number, highlighted = false): BarDatum {
  return { id, label, value, valueText: `${String(value)}%`, highlighted };
}

async function renderChart(bars: readonly BarDatum[], max?: number) {
  return render(BarChart, {
    inputs: {
      bars,
      ...(max === undefined ? {} : { max }),
      caption: 'Position',
      labelHeader: 'Measure',
      valueHeader: 'Score',
    },
  });
}

/** The `d` of each bar's fill, top to bottom; null for a bar with none. */
function fills(container: Element): (string | null)[] {
  return [...container.querySelectorAll('[data-bar]')].map(
    (row) => row.querySelector('path[data-fill]')?.getAttribute('d') ?? null,
  );
}

describe('BarChart', () => {
  it("AC-CHART-01 fills each bar to its value's share of 100, the right end a half circle", async () => {
    const { container } = await renderChart([bar('a', 'Your score', 50), bar('b', 'Market', 100)]);

    expect(fills(container)).toEqual([
      'M0 0 H96.5 A10 10 0 0 1 96.5 20 H0 Z',
      'M0 0 H203 A10 10 0 0 1 203 20 H0 Z',
    ]);
  });

  it('AC-CHART-01 measures against the maximum it is given', async () => {
    const { container } = await renderChart([bar('a', 'Impact', 100)], 200);

    expect(fills(container)).toEqual(['M0 0 H96.5 A10 10 0 0 1 96.5 20 H0 Z']);
  });

  it('AC-CHART-01 stops a value above the maximum at a full bar', async () => {
    const { container } = await renderChart([bar('a', 'Over', 140)]);

    expect(fills(container)).toEqual(['M0 0 H203 A10 10 0 0 1 203 20 H0 Z']);
  });

  it('AC-CHART-01 draws no fill for a bar of no length, and none for a negative value', async () => {
    const { container } = await renderChart([bar('a', 'None', 0), bar('b', 'Below', -12)]);

    expect(fills(container)).toEqual([null, null]);
  });

  it('AC-CHART-01 shows each label with its value beside the bar', async () => {
    await renderChart([bar('a', 'Your score', 82), bar('b', 'Market Avg', 68)]);

    expect(screen.getByText('Your score: 82%')).toBeTruthy();
    expect(screen.getByText('Market Avg: 68%')).toBeTruthy();
  });

  it('AC-CHART-01 gives a highlighted bar the main text colour and the others the subtle one', async () => {
    await renderChart([bar('a', 'Your score', 82, true), bar('b', 'Market Avg', 68)]);

    expect(screen.getByText('Your score: 82%').classList.contains('text-text')).toBe(true);
    expect(screen.getByText('Market Avg: 68%').classList.contains('text-text-subtle')).toBe(true);
  });

  it('AC-CHART-01 draws every bar over the same track', async () => {
    const { container } = await renderChart([bar('a', 'Your score', 82), bar('b', 'Market', 68)]);

    const tracks = [...container.querySelectorAll('path[data-track]')].map((track) =>
      track.getAttribute('d'),
    );
    expect(tracks).toEqual(Array<string>(2).fill('M0 0 H203 A10 10 0 0 1 203 20 H0 Z'));
  });

  it('AC-CHART-01 gives each bar its own gradient, so two charts on a page never share an id', async () => {
    const bars = [bar('a', 'Your score', 82), bar('b', 'Market', 68)];
    const { container } = await render(
      `<app-bar-chart [bars]="bars" caption="One" labelHeader="Measure" valueHeader="Score" />
       <app-bar-chart [bars]="bars" caption="Two" labelHeader="Measure" valueHeader="Score" />`,
      { imports: [BarChart], componentProperties: { bars } },
    );

    const ids = [...container.querySelectorAll('linearGradient')].map((gradient) => gradient.id);
    expect(ids).toHaveLength(4);
    expect(new Set(ids).size).toBe(4);
    const fillRefs = [...container.querySelectorAll('path[data-fill]')].map((path) =>
      path.getAttribute('fill'),
    );
    expect(fillRefs).toEqual(ids.map((id) => `url(#${id})`));
  });

  it('AC-CHART-01 hides the drawing from assistive technology: the table speaks for it', async () => {
    const { container } = await renderChart([bar('a', 'Your score', 82)]);

    expect(container.querySelector('[data-bars]')?.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('svg')?.getAttribute('focusable')).toBe('false');
  });

  it('AC-CHART-02 renders a chart table that lists every bar with its value', async () => {
    await renderChart([bar('a', 'Your score', 82), bar('b', 'Market Avg', 68)]);

    const table = screen.getByRole('table', { name: 'Position' });
    const rows = [...table.querySelectorAll('tbody tr')].map((row) =>
      [...row.querySelectorAll('th, td')].map((cell) => cell.textContent.trim()),
    );
    expect(rows).toEqual([
      ['Your score', '82%'],
      ['Market Avg', '68%'],
    ]);
  });
});
