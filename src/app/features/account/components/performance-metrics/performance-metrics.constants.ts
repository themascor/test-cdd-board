import { CompactMoney } from '../../../../shared/pipes/compact-money/compact-money';
import { Percentage } from '../../../../shared/pipes/percentage/percentage';

/** Formats a percentage with at most one decimal (`25%`, `12.4%`, DEC-13). */
export const PERCENT = new Percentage();

/** Formats dollars compactly (`$123M`, DEC-13). */
export const COMPACT_MONEY = new CompactMoney();

/**
 * The four decorative dots the Winnability card draws, as designed (DEC-15). The `id`s only give
 * `@for` a track key (`local/track-by-id`); this is not data.
 */
export const DOTS = [{ id: 0 }, { id: 1 }, { id: 2 }, { id: 3 }];

/** The element `[data-placeholder]` that stands in for Account Details until it renders (AC-PERF-01). */
export const DETAILS_PLACEHOLDER_SELECTOR = '[data-placeholder="account-details"]';

/** The translation key of the toast the links with no screen to open show (DEC-05). */
export const NOT_AVAILABLE_TOAST_KEY = 'common.toast.notAvailable';
