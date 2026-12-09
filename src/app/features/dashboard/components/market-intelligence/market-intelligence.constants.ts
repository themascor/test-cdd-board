import type { NewsImpact } from '../../../../api/generated';

/** The dot's background utility per news impact, written out in full so Tailwind finds them. */
export const IMPACT_DOT_CLASSES: Record<NewsImpact, string> = {
  high: 'bg-danger',
  medium: 'bg-warning',
  low: 'bg-primary-strong',
};

/** The card's final height in pixels (D-DASH.market-intelligence), so loading doesn't shift the page. */
export const CARD_HEIGHT_PX = 273;
