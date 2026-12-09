import {
  APPETITE_FILTERS,
  STATUS_FILTERS,
  type GroupBy,
  type MyAccountsPageState,
} from '../models/my-accounts.model';

/** The translation key of the success toast after an account is added (AC-MANAGE-10). */
export const ACCOUNT_ADDED_TOAST_KEY = 'dashboard.myAccounts.added';

/** The translation key of the success toast after an account is edited (AC-MANAGE-11). */
export const ACCOUNT_UPDATED_TOAST_KEY = 'dashboard.myAccounts.updated';

/** A write the server refused because another account has the number (AC-MANAGE-09). */
export const HTTP_CONFLICT = 409;

/** A write the server refused because the account's version has moved on (AC-MANAGE-09). */
export const HTTP_PRECONDITION_FAILED = 412;

/** A write the server refused because a field broke a rule (AC-MANAGE-09). */
export const HTTP_BAD_REQUEST = 400;

/** The accounts the My accounts table shows per page (AC-DASH-10). */
export const MY_ACCOUNTS_PAGE_SIZE = 10;

export const FIRST_PAGE = 1;

/** The header that carries the number of accounts the query matches in all (AC-DASH-16). */
export const TOTAL_COUNT_HEADER = 'X-Total-Count';

export const INITIAL_PAGE_STATE: MyAccountsPageState = {
  progress: 'loading',
  rows: [],
  total: 0,
  loaded: false,
};

/** The values a grouping has, in the order its groups show: the filters' order. */
export const GROUP_ORDERS: Readonly<Record<Exclude<GroupBy, 'none'>, readonly string[]>> = {
  status: STATUS_FILTERS,
  appetite: APPETITE_FILTERS,
};
