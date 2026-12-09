import { BAR_HEIGHT, BAR_RADIUS, TRACK_WIDTH } from './bar-chart.constants';
import type { BarDatum, BarView } from './models/bar-chart.model';

/** Rounds to two decimals, so a path reads `H96.5` rather than `H96.50000000001`. */
function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/** How long a bar of `value ÷ max` of `length` is: none for no share, never shorter than its rounded end. */
function barLength(value: number, max: number, length: number): number {
  const share = Math.min(Math.max(value / max, 0), 1);
  return share === 0 ? 0 : round(Math.max(share * length, BAR_RADIUS));
}

/** The fill of a bar `length` long, its right end a half circle; empty for a bar of no length. */
function fillPath(length: number): string {
  if (length === 0) {
    return '';
  }
  const end = length - BAR_RADIUS;
  return `M0 0 H${String(end)} A${String(BAR_RADIUS)} ${String(BAR_RADIUS)} 0 0 1 ${String(end)} ${String(BAR_HEIGHT)} H0 Z`;
}

/**
 * What to draw for these bars, each `value ÷ max` of `trackWidth` long, between none and the
 * whole width. A bar of no length has no fill; a short one is drawn at least as long as its
 * rounded end.
 */
export function buildBarViews(
  bars: readonly BarDatum[],
  max: number,
  trackWidth = TRACK_WIDTH,
): BarView[] {
  return bars.map((bar, index) => {
    const length = barLength(bar.value, max, trackWidth);
    return {
      id: bar.id,
      number: index + 1,
      label: bar.label,
      valueText: bar.valueText,
      text: `${bar.label}: ${bar.valueText}`,
      fillPath: fillPath(length),
      width: length,
      highlighted: bar.highlighted ?? false,
    };
  });
}
