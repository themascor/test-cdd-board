import type { WinnabilityFactor } from '../../../../api/generated';
import type { BarDatum } from '../../../../shared/components/bar-chart/models/bar-chart.model';

/** An impact with its sign: `+28%` for a gain, `-24%` for a loss, `0%` for none (AC-ACCT-13). */
function signedPercent(impact: number): string {
  const sign = impact > 0 ? '+' : impact < 0 ? '-' : '';
  return `${sign}${String(Math.abs(impact))}%`;
}

/**
 * The bars of one list, in the order the API gives them: each as long as the factor's impact,
 * whichever its sign, with the sign kept in the label.
 */
export function buildFactorBars(factors: readonly WinnabilityFactor[]): BarDatum[] {
  return factors.map(({ factor, impact }, index) => ({
    id: `factor-${String(index)}`,
    label: factor,
    value: Math.abs(impact),
    valueText: signedPercent(impact),
  }));
}

/** The impact a full-length bar stands for: the list's largest, so the longest bar fills the width. */
export function largestImpact(factors: readonly WinnabilityFactor[]): number {
  return Math.max(1, ...factors.map(({ impact }) => Math.abs(impact)));
}
