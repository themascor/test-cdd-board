import { PLOT_BOTTOM, PLOT_LEFT, PLOT_RIGHT, PLOT_TOP } from './line-chart.constants';
import type { LineChartView, LinePoint } from './models/line-chart.model';

/** Rounds to two decimals, so a path reads `M16 44` rather than `M16 44.000000001`. */
function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Where the line and its x labels go for these points: spread evenly from the left of the plot to
 * its right, the lowest value on the bottom edge and the highest on the top edge. A flat series, or
 * a single point, sits in the middle of the plot's height and width.
 */
export function buildLineChartView(points: readonly LinePoint[]): LineChartView {
  const values = points.map((point) => point.value);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const middleY = (PLOT_TOP + PLOT_BOTTOM) / 2;
  const middleX = (PLOT_LEFT + PLOT_RIGHT) / 2;
  const step = points.length > 1 ? (PLOT_RIGHT - PLOT_LEFT) / (points.length - 1) : 0;

  const placed = points.map((point, index) => ({
    id: point.id,
    label: point.label,
    x: round(points.length > 1 ? PLOT_LEFT + index * step : middleX),
    y: round(
      high === low
        ? middleY
        : PLOT_BOTTOM - ((point.value - low) / (high - low)) * (PLOT_BOTTOM - PLOT_TOP),
    ),
  }));

  // A single point is drawn as a zero-length line: the round cap makes it a dot.
  const drawn = placed.length === 1 ? [...placed, ...placed] : placed;
  const path = drawn
    .map(({ x, y }, index) => `${index === 0 ? 'M' : 'L'}${String(x)} ${String(y)}`)
    .join(' ');

  return {
    path,
    ticks: placed.map(({ id, label, x }) => ({ id, label, x })),
  };
}
