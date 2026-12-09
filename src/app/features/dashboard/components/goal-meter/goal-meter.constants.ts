import { CompactMoney } from '../../../../shared/pipes/compact-money/compact-money';
import { Percentage } from '../../../../shared/pipes/percentage/percentage';
import { MeterTone } from './models/goal.model';

/** The shared pipes' formatting, for the strings a meter puts in its accessible name. */
export const PERCENT = new Percentage();
export const MONEY = new CompactMoney();

/** The loss-ratio bar runs from 0% to this percentage. */
export const MARKER_SCALE_MAX = 100;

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

/** The value label sits at the value but keeps this clear of both bar ends, in percent of the bar. */
export const LABEL_MIN_POSITION = 12;
export const LABEL_MAX_POSITION = 88;
