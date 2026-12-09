import type { BarDatum, BarView } from './models/bar-chart.model';

/** What to draw for these bars, each as a share of `max`. */
export function buildBarViews(_bars: readonly BarDatum[], _max: number): BarView[] {
  throw new Error('not implemented');
}
