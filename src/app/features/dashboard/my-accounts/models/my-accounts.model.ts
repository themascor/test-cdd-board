import type { Appetite } from '../../../../api/generated';
import type { StatusDotColor } from '../../../../shared/components/status-dot/models/status-dot.model';

/** One column of the My accounts table. */
export interface MyAccountsColumn {
  readonly id: string;
  /** The translation key of the column header. */
  readonly labelKey: string;
  /** Tailwind classes for the column's width, as a share of the table. */
  readonly widthClass: string;
  /** The column's header and cells end at its right edge, 20 px short of it. */
  readonly end?: boolean;
}

/** One My accounts row as the table shows it: the account's fields, prepared for display. */
export interface MyAccountRow {
  /** The account's id, which tracks the row and is the account page's route parameter. */
  readonly id: number;
  readonly name: string;
  /** The account's segment, shown below the name. */
  readonly segment: string;
  readonly line: string;
  readonly broker: string;
  /** The renewal date as an ISO date. */
  readonly renewalDate: string;
  readonly premium: number;
  readonly ratedPremium: number;
  /** The loss ratio as a percentage (`32` is 32%). */
  readonly lossRatio: number;
  readonly appetite: Appetite;
  /** The status as the data names it (Active, Under review). */
  readonly status: string;
  /** The colour role of the status dot. */
  readonly statusColor: StatusDotColor;
  readonly triage: number;
  /** The winnability level's name. */
  readonly winnability: string;
}

/** The column ids and API fields the accounts can be sorted by (AC-DASH-14). */
export const ACCOUNT_SORT_FIELDS = [
  'name',
  'renewalDate',
  'premium',
  'lossRatio',
  'triage',
] as const;

/** One field the accounts can be sorted by: the API's `_sort` value, which is also its column id. */
export type AccountSortField = (typeof ACCOUNT_SORT_FIELDS)[number];

/** The API's `_order` values. */
export type SortOrder = 'asc' | 'desc';

/** The accounts' sort: one field in one direction. */
export interface AccountSort {
  readonly field: AccountSortField;
  readonly order: SortOrder;
}

/** The statuses the Status filter offers beside "All" (AC-DASH-13). */
export const STATUS_FILTERS = ['Active', 'Under review'] as const;

/** A status the accounts can be filtered by. */
export type StatusFilter = (typeof STATUS_FILTERS)[number];

/** What the person asked of the list: search term, filters and sort. `null` is "All" or unsorted. */
export interface MyAccountsQuery {
  /** The trimmed search term; empty when there is none. */
  readonly q: string;
  readonly status: StatusFilter | null;
  readonly appetite: Appetite | null;
  readonly sort: AccountSort | null;
}

/** The query before the person has asked for anything. */
export const EMPTY_QUERY: MyAccountsQuery = { q: '', status: null, appetite: null, sort: null };

/** One choice of a filter select: its value (`null` is "All") and the translation key of its label. */
export interface FilterChoice<T> {
  readonly value: T;
  readonly labelKey: string;
}

/** Translated labels by their translation key. */
export type LabelsByKey = Readonly<Record<string, string>>;
