import type { Policy } from '../../../../api/generated';
import type { ExposureShare } from './models/exposure-share.model';

/**
 * The lines with the largest share of the policies' total premium, largest first (DEC-22).
 * A line's premium is the sum over its policies; its share is that over the sum over all of them.
 */
export function topExposureShares(
  _policies: readonly Policy[],
  _count: number,
): readonly ExposureShare[] {
  throw new Error('not implemented');
}
