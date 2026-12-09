import { Percentage } from '../../../../shared/pipes/percentage/percentage';

/** Formats a score as a percentage with at most one decimal (`82%`, `79.5%`, DEC-13). */
export const PERCENT = new Percentage();

/** The region's final height in pixels (D-ACCT.winnability-summary), so loading doesn't shift the page. */
export const SUMMARY_HEIGHT_PX = 262;

/** The translation keys the charts' labels use: the chart components take their text already translated. */
export const LABEL_KEYS = {
  now: 'account.winnabilitySummary.now',
  yourScore: 'account.winnabilitySummary.yourScore',
  marketAvg: 'account.winnabilitySummary.marketAvg',
  topCompetitor: 'account.winnabilitySummary.topCompetitor',
} as const;

/** The month names of the trend's x axis: English only (DEC-25). */
export const MONTH_NAME = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });

/**
 * The four decorative dots the level chip draws, as designed (DEC-15). The `id`s only give `@for`
 * a track key (`local/track-by-id`); this is not data.
 */
export const DOTS = [{ id: 0 }, { id: 1 }, { id: 2 }, { id: 3 }];
