import { Percentage } from '@shared/pipes/percentage/percentage';

/** How many lines Exposure Distribution charts. */
export const EXPOSURE_LINES = 3;

/** Formats a share with at most one decimal (`71.4%`, `20%`, DEC-13). */
export const PERCENT = new Percentage();

/** The card's final height in pixels (D-ACCT.performance-metrics), so loading doesn't shift the page. */
export const CARD_HEIGHT_PX = 178;

/** The share of a line as a percentage of the total. */
export const PERCENT_SCALE = 100;
