import { BAR_HEIGHT, BAR_RADIUS, TRACK_WIDTH } from './bar-chart.constants';
import type { BarDatum, BarView } from './models/bar-chart.model';

/** Rounds to two decimals, so a path reads `H96.5` rather than `H96.50000000001`. */
function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * The fill of a bar `value ÷ max` of the track long, between none and the whole track. A bar of
 * no length has no fill; a short one is drawn at least as long as its rounded end.
 */
function fillPath(value: number, max: number): string {
  const share = Math.min(Math.max(value / max, 0), 1);
  if (share === 0) {
    return '';
  }
  const end = round(Math.max(share * TRACK_WIDTH, BAR_RADIUS)) - BAR_RADIUS;
  return `M0 0 H${String(end)} A${String(BAR_RADIUS)} ${String(BAR_RADIUS)} 0 0 1 ${String(end)} ${String(BAR_HEIGHT)} H0 Z`;
}

/** What to draw for these bars, each as a share of `max`. */
export function buildBarViews(bars: readonly BarDatum[], max: number): BarView[] {
  return bars.map((bar) => ({
    id: bar.id,
    text: `${bar.label}: ${bar.valueText}`,
    fillPath: fillPath(bar.value, max),
    highlighted: bar.highlighted ?? false,
  }));
}
