/**
 * The bars' own units, cut from Position in D-ACCT.winnability-summary: each bar is drawn in a
 * 213 × 20 track whose right end is a half circle, and the fill is the value's share of the track.
 */
export const TRACK_WIDTH = 213;
export const BAR_HEIGHT = 20;
export const BAR_RADIUS = BAR_HEIGHT / 2;
/** The track: flat on the left, a half circle on the right. */
export const TRACK_PATH = `M0 0 H${String(TRACK_WIDTH - BAR_RADIUS)} A${String(BAR_RADIUS)} ${String(BAR_RADIUS)} 0 0 1 ${String(TRACK_WIDTH - BAR_RADIUS)} ${String(BAR_HEIGHT)} H0 Z`;

/** The longest a factor bar gets: the design's top Increasing Winnability bar (D-ACCT.winnability-factors). */
export const FACTOR_BAR_WIDTH = 274;

/**
 * What each tone colours: the fill's gradient stops, and the number circle's border and text. The
 * classes are written out in full so Tailwind generates them.
 */
export const TONE_CLASSES = {
  primary: { stop: '[stop-color:var(--color-primary)]', badge: 'border-primary text-primary' },
  success: { stop: '[stop-color:var(--color-success)]', badge: 'border-success text-success' },
  warning: { stop: '[stop-color:var(--color-warning)]', badge: 'border-warning text-warning' },
} as const;
