/** Formats dollars compactly: `$2.3M`, `$875K` (DEC-13). */
export const COMPACT_DOLLARS = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
});
