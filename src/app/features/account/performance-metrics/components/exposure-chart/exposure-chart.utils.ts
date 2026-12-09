import type { Policy } from '@api/index';

import { PERCENT_SCALE } from './exposure-chart.constants';
import type { ExposureShare } from './models/exposure-share.model';

/**
 * The lines with the largest share of the policies' total premium, largest first (DEC-22).
 * A line's premium is the sum over its policies; its share is that over the sum over all of them.
 * A line with no premium has no share to show.
 */
export function topExposureShares(
  policies: readonly Policy[],
  count: number,
): readonly ExposureShare[] {
  const premiumByLine = new Map<string, number>();
  let total = 0;
  for (const { lob, premium } of policies) {
    premiumByLine.set(lob, (premiumByLine.get(lob) ?? 0) + premium);
    total += premium;
  }
  if (total <= 0) {
    return [];
  }
  return [...premiumByLine]
    .map(([line, premium]) => ({ line, share: (premium / total) * PERCENT_SCALE }))
    .filter(({ share }) => share > 0)
    .sort((a, b) => b.share - a.share)
    .slice(0, count);
}
