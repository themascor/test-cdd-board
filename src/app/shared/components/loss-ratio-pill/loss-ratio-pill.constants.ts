import { LossRatioTone } from './models/loss-ratio.model';

/** Below this percentage a loss ratio is `success`; from here to `DANGER_FROM` it is `warning` (DEC-12). */
export const WARNING_FROM = 35;

/** From this percentage a loss ratio is `danger` (DEC-12). */
export const DANGER_FROM = 60;

/** Utility classes per tone, written out in full so Tailwind finds them. */
export const TONE_CLASSES: Record<LossRatioTone, string> = {
  success: 'bg-success text-text-on-primary',
  warning: 'bg-warning text-text-on-success',
  danger: 'bg-danger text-text-on-primary',
};
