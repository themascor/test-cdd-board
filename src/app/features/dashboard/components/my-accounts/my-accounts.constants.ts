import type { Appetite } from '../../../../api/generated';
import type { ToolbarOption } from '../../../../shared/components/list-toolbar/list-toolbar.model';
import { ACCOUNT_SORT_FIELDS, type StatusFilter } from '../../models/my-accounts.model';
import type { FilterChoice } from '../../models/my-accounts.model';

/** The card's height in the design, in px: the loading skeleton's height and the card's minimum. */
export const CARD_HEIGHT_PX = 395;

/** The height of the table's area in the card, in px: the loading skeleton's height. */
export const TABLE_AREA_HEIGHT_PX = 300;

/** The Sort menu's options, in the design's order (AC-DASH-14). Each id is the API's `_sort` value. */
export const SORT_OPTIONS: readonly ToolbarOption[] = ACCOUNT_SORT_FIELDS.map((field) => ({
  id: field,
  labelKey: `dashboard.myAccounts.sort.${field}`,
}));

/** The Group menu's options (AC-DASH-15 groups the rows by them). */
export const GROUP_OPTIONS: readonly ToolbarOption[] = [
  { id: 'none', labelKey: 'dashboard.myAccounts.group.none' },
  { id: 'status', labelKey: 'dashboard.myAccounts.group.status' },
  { id: 'appetite', labelKey: 'dashboard.myAccounts.group.appetite' },
];

const ALL_CHOICE: FilterChoice<null> = {
  value: null,
  labelKey: 'dashboard.myAccounts.filters.all',
};

/** The Status select's choices (AC-DASH-13). */
export const STATUS_CHOICES: readonly FilterChoice<StatusFilter | null>[] = [
  ALL_CHOICE,
  { value: 'Active', labelKey: 'dashboard.myAccounts.filters.statuses.active' },
  { value: 'Under review', labelKey: 'dashboard.myAccounts.filters.statuses.underReview' },
];

/** The Appetite select's choices (AC-DASH-13). */
export const APPETITE_CHOICES: readonly FilterChoice<Appetite | null>[] = [
  ALL_CHOICE,
  { value: 'High', labelKey: 'dashboard.myAccounts.filters.appetites.high' },
  { value: 'Medium', labelKey: 'dashboard.myAccounts.filters.appetites.medium' },
  { value: 'Cautious', labelKey: 'dashboard.myAccounts.filters.appetites.cautious' },
];

/** Every translation key the filter selects show, for one lookup of their labels. */
export const FILTER_LABEL_KEYS: readonly string[] = [
  ...STATUS_CHOICES.map((choice) => choice.labelKey),
  ...APPETITE_CHOICES.map((choice) => choice.labelKey),
];
