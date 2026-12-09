import type { Observable } from 'rxjs';
import type { TranslateService } from '@ngx-translate/core';

import type { ToolbarOption } from '@shared/components/list-toolbar/models/list-toolbar.model';
import type { MenuItem } from '@shared/components/menu/models/menu.model';
import type { StatusDotColor } from '@shared/components/status-dot/models/status-dot.model';

import type { LabelsByKey, PoliciesColumn, StatusChoice } from './models/policies-table.model';
import type { PolicyGrouping } from './models/policy-row.model';

/** The height of the table's area in the card, in px, as the design's four rows draw it (header 32, rows 4 x 67, TOTAL 43): the loading skeleton's height. */
export const TABLE_AREA_HEIGHT_PX = 343;

/** A rate change of this percentage or more is drawn in `color.danger` (AC-ACCT-20, DEC-13). */
export const RATE_CHANGE_DANGER_FROM = 5;

/**
 * The columns, in the design's order. Each width is the column's share of the 1560 px the design
 * gives the table (D-ACCT.policies-table).
 */
export const COLUMNS: readonly PoliciesColumn[] = [
  { id: 'line', labelKey: 'account.policiesTable.columns.line', widthClass: 'w-[13.85%]' },
  {
    id: 'effective',
    labelKey: 'account.policiesTable.columns.effectiveDate',
    widthClass: 'w-[7.24%]',
  },
  {
    id: 'expiration',
    labelKey: 'account.policiesTable.columns.expirationDate',
    widthClass: 'w-[8.08%]',
  },
  { id: 'status', labelKey: 'account.policiesTable.columns.status', widthClass: 'w-[8.27%]' },
  {
    id: 'expiringTech',
    labelKey: 'account.policiesTable.columns.expiringTech',
    widthClass: 'w-[8.59%]',
  },
  {
    id: 'expiringPremium',
    labelKey: 'account.policiesTable.columns.expiringPremium',
    widthClass: 'w-[9.29%]',
  },
  {
    id: 'renewalToTech',
    labelKey: 'account.policiesTable.columns.renewalToTech',
    widthClass: 'w-[9.81%]',
  },
  {
    id: 'renewalTech',
    labelKey: 'account.policiesTable.columns.renewalTech',
    widthClass: 'w-[8.46%]',
  },
  {
    id: 'premium',
    labelKey: 'account.policiesTable.columns.premium',
    widthClass: 'w-[9.23%]',
  },
  {
    id: 'rateChange',
    labelKey: 'account.policiesTable.columns.rateChange',
    widthClass: 'w-[7.24%]',
  },
  {
    id: 'lossRatio',
    labelKey: 'account.policiesTable.columns.lossRatio',
    widthClass: 'w-[6.41%]',
  },
];

/** The width of the actions column, which has no visible header (the design's last 55 px). */
export const ACTIONS_WIDTH_CLASS = 'w-[3.53%]';

/** The columns a group header spans: every column and the actions column. */
export const COLUMN_COUNT = COLUMNS.length + 1;

/** The columns the TOTAL row's label spans: Line to Status, the design's first four. */
export const TOTAL_LABEL_SPAN = 4;

/** The status dot's colour role per status. */
export const STATUS_COLORS: Readonly<Record<string, StatusDotColor | undefined>> = {
  Active: 'success',
  Pending: 'warning',
};

/** The Group menu's options (AC-ACCT-22); each `id` is the grouping it chooses. */
export const GROUP_OPTIONS: readonly (ToolbarOption & { readonly id: PolicyGrouping })[] = [
  { id: 'none', labelKey: 'account.policiesTable.group.none' },
  { id: 'status', labelKey: 'account.policiesTable.group.status' },
  { id: 'line', labelKey: 'account.policiesTable.group.line' },
];

/** The Status select's choices (AC-ACCT-22). */
export const STATUS_CHOICES: readonly StatusChoice[] = [
  { value: null, labelKey: 'account.policiesTable.filters.all' },
  { value: 'Active', labelKey: 'account.policiesTable.filters.active' },
  { value: 'Pending', labelKey: 'account.policiesTable.filters.pending' },
];

/** The labels before the translations have arrived. */
export const NO_LABELS: LabelsByKey = {};

/** The Status select's labels by translation key, which follow the active language. */
export function labelsOf(translate: TranslateService): Observable<LabelsByKey> {
  // `stream` is typed loosely: given several keys it emits an object of translations by key.
  return translate.stream(
    STATUS_CHOICES.map((choice) => choice.labelKey),
  ) as Observable<LabelsByKey>;
}

/** The row menu's one item: opening the policy in the edit dialog (AC-POL-01). */
export const ROW_ITEMS: readonly MenuItem[] = [
  { id: 'edit', labelKey: 'account.policiesTable.edit' },
];

/** The look of a row's actions button: the icon alone (the policy number is its hidden name). */
export const ACTIONS_BUTTON_CLASS = 'inline-flex cursor-pointer rounded-full text-text';

/** The status of a request that got no answer. */
export const HTTP_NO_ANSWER = 0;

/** The status of a policy that doesn't exist (any more). */
export const HTTP_NOT_FOUND = 404;

/** A write the server refused because another policy has the number (AC-POL-08). */
export const HTTP_CONFLICT = 409;

/** A write the server refused because the policy's version has moved on (AC-POL-08). */
export const HTTP_PRECONDITION_FAILED = 412;

/** The translation keys of the toasts a failed save shows (AC-POL-07, AC-POL-08, AC-DATA-05). */
export const SAVE_TOAST_KEYS = {
  changedElsewhere: 'policy.save.changedElsewhere',
  network: 'errors.network',
  notFound: 'errors.notFound',
  server: 'errors.server',
  other: 'errors.other',
} as const;

/** From this status up the server failed. */
export const SERVER_ERROR_FROM = 500;
