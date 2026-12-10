import type { MenuItem } from '@shared/components/menu/models/menu.model';
import type { StatusDotColor } from '@shared/components/status-dot/models/status-dot.model';

import type { MyAccountsColumn } from '../../models/my-accounts.model';
import { APPETITE_CHOICES, STATUS_CHOICES } from '../../my-accounts.constants';

/**
 * The columns, in the design's order. Each width is the column's share of the 1599 px the design
 * gives the table, written out in full so Tailwind finds the classes.
 */
export const COLUMNS: readonly MyAccountsColumn[] = [
  {
    id: 'name',
    labelKey: 'dashboard.myAccounts.columns.name',
    widthClass: 'w-[18.89%]',
  },
  { id: 'line', labelKey: 'dashboard.myAccounts.columns.line', widthClass: 'w-[11.44%]' },
  { id: 'broker', labelKey: 'dashboard.myAccounts.columns.broker', widthClass: 'w-[11.44%]' },
  {
    id: 'renewalDate',
    labelKey: 'dashboard.myAccounts.columns.renewalDate',
    widthClass: 'w-[6.75%]',
  },
  {
    id: 'premium',
    labelKey: 'dashboard.myAccounts.columns.premium',
    widthClass: 'w-[4.69%]',
    end: true,
  },
  {
    id: 'ratedPremium',
    labelKey: 'dashboard.myAccounts.columns.ratedPremium',
    widthClass: 'w-[7.25%]',
    end: true,
  },
  {
    id: 'lossRatio',
    labelKey: 'dashboard.myAccounts.columns.lossRatio',
    widthClass: 'w-[5.82%]',
  },
  { id: 'appetite', labelKey: 'dashboard.myAccounts.columns.appetite', widthClass: 'w-[6.38%]' },
  { id: 'status', labelKey: 'dashboard.myAccounts.columns.status', widthClass: 'w-[7.82%]' },
  { id: 'triage', labelKey: 'dashboard.myAccounts.columns.triage', widthClass: 'w-[5.19%]' },
  {
    id: 'winnability',
    labelKey: 'dashboard.myAccounts.columns.winnability',
    widthClass: 'w-[11.51%]',
  },
];

/** The width of the actions column, which has no visible header (the design's last 45 px). */
export const ACTIONS_WIDTH_CLASS = 'w-[2.81%]';

/** The status dot's colour role per status. */
export const STATUS_COLORS: Readonly<Record<string, StatusDotColor | undefined>> = {
  Active: 'success',
  'Under review': 'primary-strong',
};

/** The item ids of a row's actions menu (DEC-37). */
export const OPEN_ACCOUNT_ID = 'open-account';
export const EDIT_ACCOUNT_ID = 'edit-account';
export const DELETE_ACCOUNT_ID = 'delete-account';

const OPEN_ACCOUNT_ITEM: MenuItem = {
  id: OPEN_ACCOUNT_ID,
  labelKey: 'dashboard.myAccounts.openAccount',
};

/** A viewer's row menu: "Open account" only. */
export const VIEWER_MENU_ITEMS: readonly MenuItem[] = [OPEN_ACCOUNT_ITEM];

/** An underwriter's row menu: "Open account", "Edit" and "Delete". */
export const UNDERWRITER_MENU_ITEMS: readonly MenuItem[] = [
  OPEN_ACCOUNT_ITEM,
  { id: EDIT_ACCOUNT_ID, labelKey: 'dashboard.myAccounts.editAccount' },
  { id: DELETE_ACCOUNT_ID, labelKey: 'dashboard.myAccounts.deleteAccount' },
];

/** The look of a row's actions button: a round outlined icon button, as drawn in the design. */
export const ACTIONS_BUTTON_CLASS =
  'inline-flex cursor-pointer rounded-full text-text transition-opacity hover:opacity-80';

/** The translation key of each status and appetite a group can be named after. */
export const GROUP_LABEL_KEYS: Readonly<Record<string, string | undefined>> = Object.fromEntries(
  [...STATUS_CHOICES, ...APPETITE_CHOICES].flatMap((choice) =>
    choice.value === null ? [] : [[choice.value, choice.labelKey]],
  ),
);

/** The id of the one group that holds rows which are not grouped. */
export const UNGROUPED_ID = 'all';

/** The menu items that change data: offline they are disabled (DEC-68). */
export const OFFLINE_DISABLED_IDS: readonly string[] = [EDIT_ACCOUNT_ID, DELETE_ACCOUNT_ID];
