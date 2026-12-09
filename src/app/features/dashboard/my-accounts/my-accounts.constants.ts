import type { TranslateService } from '@ngx-translate/core';
import type { Observable } from 'rxjs';

import type { Appetite } from '@api/index';
import type { ToolbarOption } from '@shared/components/list-toolbar/models/list-toolbar.model';

import {
  ACCOUNT_SORT_FIELDS,
  type FilterChoice,
  type LabelsByKey,
  type StatusFilter,
} from './models/my-accounts.model';

/** The height of the table's area in the card, in px: the loading skeleton's height. */
export const TABLE_AREA_HEIGHT_PX = 300;

/** The Sort menu's options, in the design's order (AC-DASH-14). Each id is the API's `_sort` value. */
export const SORT_OPTIONS: readonly ToolbarOption[] = ACCOUNT_SORT_FIELDS.map((field) => ({
  id: field,
  labelKey: `dashboard.myAccounts.sort.${field}`,
}));

/** The translation key of the info toast for a control without a screen (DEC-05). */
export const NOT_AVAILABLE_TOAST_KEY = 'common.toast.notAvailable';

/** The translation key of the success toast after an account is deleted (AC-MANAGE-13). */
export const ACCOUNT_DELETED_TOAST_KEY = 'dashboard.myAccounts.deleted';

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

/** The labels before the translations have arrived. */
export const NO_LABELS: LabelsByKey = {};

/** The filter selects' labels by translation key, which follow the active language. */
export function labelsOf(translate: TranslateService): Observable<LabelsByKey> {
  // `stream` is typed loosely: given several keys it emits an object of translations by key.
  return translate.stream([...FILTER_LABEL_KEYS]) as Observable<LabelsByKey>;
}
