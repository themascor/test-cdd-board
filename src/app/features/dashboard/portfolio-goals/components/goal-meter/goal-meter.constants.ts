import { CompactMoney } from '@shared/pipes/compact-money/compact-money';
import { Percentage } from '@shared/pipes/percentage/percentage';

import { Goal, MeterTone } from './models/goal.model';
import type { BandStatus } from './models/meter-view.model';

/** The shared pipes' formatting, for the strings a meter puts in its accessible name. */
export const PERCENT = new Percentage();
export const MONEY = new CompactMoney();

/** The loss-ratio bar runs from 0% to this percentage. */
export const MARKER_SCALE_MAX = 100;

/** The height a meter takes in the Portfolio goals column, at the design's spacing. */
export const HEIGHT_CLASSES: Record<Goal['kind'], string> = {
  marker: 'h-32',
  band: 'h-32',
  progress: 'h-[88px]',
};

/**
 * The retention bar's scale, read from the design (D-DASH.portfolio-goals): it starts this many
 * points below the target range and ends this many above it, so the range keeps its place in the bar.
 */
export const BAND_SCALE_BELOW = 18;
export const BAND_SCALE_ABOVE = 12;

/** Below the range, the bar is amber for this many points above its start, red before that. */
export const BAND_RED_BELOW = 12;

/** The retention meter's accessible range, in percent. */
export const BAND_VALUE_MAX = 100;

/** Background utility per segment tone, written out in full so Tailwind finds them. */
export const SEGMENT_CLASSES: Record<MeterTone, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-gauge-danger',
};

/** Text and marker colour utility per tone, written out in full so Tailwind finds them. */
export const TONE_TEXT_CLASSES: Record<MeterTone, string> = {
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
};

/** The value label's text colour on a bar stretch of each tone: dark on amber, light elsewhere. */
export const VALUE_LABEL_CLASSES: Record<MeterTone, string> = {
  success: 'text-text',
  warning: 'text-text-on-success',
  danger: 'text-text',
};

/** The value label sits at the value but keeps this clear of both bar ends, in percent of the bar. */
export const LABEL_MIN_POSITION = 12;
export const LABEL_MAX_POSITION = 88;

/** The tone of the retention meter for each place the value can stand against the range. */
export const BAND_TONES: Record<BandStatus, MeterTone> = {
  on: 'success',
  below: 'danger',
  above: 'warning',
};

/** The translation keys of the retention meter's status text, by where the value stands. */
export const BAND_STATUS_KEYS: Record<BandStatus, string> = {
  on: 'dashboard.portfolioGoals.status.onTarget',
  below: 'dashboard.portfolioGoals.status.belowTarget',
  above: 'dashboard.portfolioGoals.status.aboveTarget',
};

/** The translation keys of the retention meter's accessible name, by where the value stands. */
export const BAND_NAME_KEYS: Record<BandStatus, string> = {
  on: 'dashboard.portfolioGoals.name.bandOn',
  below: 'dashboard.portfolioGoals.name.bandBelow',
  above: 'dashboard.portfolioGoals.name.bandAbove',
};
