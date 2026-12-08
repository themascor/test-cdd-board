/** Formats a number with at most one decimal and no trailing zero: `32`, `5.7` (DEC-13). */
export const ONE_DECIMAL = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});
