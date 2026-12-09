import { render, screen } from '@testing-library/angular';

import { LineChart } from './line-chart.component';
import type { LinePoint } from './models/line-chart.model';

function point(id: string, label: string, value: number): LinePoint {
  return { id, label, value, valueText: `${String(value)}%` };
}

async function renderChart(points: readonly LinePoint[]) {
  return render(LineChart, {
    inputs: {
      points,
      caption: 'Historical trend',
      labelHeader: 'Month',
      valueHeader: 'Mean score',
    },
  });
}

/** The line's `d`. */
function linePath(container: Element): string | null | undefined {
  return container.querySelector('path[data-line]')?.getAttribute('d');
}

describe('LineChart', () => {
  it('AC-CHART-01 draws the lowest value at the bottom and the highest at the top of the plot, the points evenly spread', async () => {
    const { container } = await renderChart([
      point('a', 'Jan', 60),
      point('b', 'Feb', 80),
      point('c', 'Mar', 70),
    ]);

    expect(linePath(container)).toBe('M16 44 L156 2 L296 23');
  });

  it('AC-CHART-01 spreads five points 70 units apart', async () => {
    const { container } = await renderChart([
      point('a', 'Jan', 50),
      point('b', 'Feb', 50),
      point('c', 'Mar', 100),
      point('d', 'Apr', 100),
      point('e', 'May', 50),
    ]);

    expect(linePath(container)).toBe('M16 44 L86 44 L156 2 L226 2 L296 44');
  });

  it('AC-CHART-01 draws a flat series across the middle of the plot', async () => {
    const { container } = await renderChart([point('a', 'Jan', 75), point('b', 'Feb', 75)]);

    expect(linePath(container)).toBe('M16 23 L296 23');
  });

  it('AC-CHART-01 draws a single point as a dot in the middle', async () => {
    const { container } = await renderChart([point('a', 'Now', 82)]);

    expect(linePath(container)).toBe('M156 23 L156 23');
  });

  it('AC-CHART-01 draws no line without points', async () => {
    const { container } = await renderChart([]);

    expect(container.querySelector('path[data-line]')).toBeNull();
    expect(container.querySelector('svg')).toBeTruthy();
  });

  it('AC-CHART-01 labels each point on the x axis, under the point', async () => {
    const { container } = await renderChart([
      point('a', 'Jan', 60),
      point('b', 'Feb', 80),
      point('c', 'Now', 70),
    ]);

    const ticks = [...container.querySelectorAll('text')].map((text) => [
      text.textContent.trim(),
      text.getAttribute('x'),
    ]);
    expect(ticks).toEqual([
      ['Jan', '16'],
      ['Feb', '156'],
      ['Now', '296'],
    ]);
  });

  it('AC-CHART-01 is decorative to assistive technology: the SVG is hidden and the table speaks', async () => {
    const { container } = await renderChart([point('a', 'Jan', 60), point('b', 'Feb', 80)]);
    const svg = container.querySelector('svg');

    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.getAttribute('focusable')).toBe('false');
  });

  it('AC-CHART-02 renders a chart table that lists every point with its value', async () => {
    await renderChart([point('a', 'Jan', 60), point('b', 'Now', 80)]);

    const table = screen.getByRole('table', { name: 'Historical trend' });
    const rows = [...table.querySelectorAll('tbody tr')].map((row) =>
      [...row.querySelectorAll('th, td')].map((cell) => cell.textContent.trim()),
    );
    expect(rows).toEqual([
      ['Jan', '60%'],
      ['Now', '80%'],
    ]);
    expect(
      [...table.querySelectorAll('th[scope="col"]')].map((header) => header.textContent.trim()),
    ).toEqual(['Month', 'Mean score']);
  });
});
