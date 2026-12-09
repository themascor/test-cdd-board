import type { Account, Appetite } from '@api/index';
import type { StatusDotColor } from '@shared/components/status-dot/models/status-dot.model';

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
  /** The rated premium in dollars, or `null` when the account has none (DEC-47). */
  readonly ratedPremium: number | null;
  /** The loss ratio as a percentage (`32` is 32%), or `null` when the account has none (DEC-47). */
  readonly lossRatio: number | null;
  readonly appetite: Appetite;
  /** The status as the data names it (Active, Under review). */
  readonly status: string;
  /** The colour role of the status dot. */
  readonly statusColor: StatusDotColor;
  readonly triage: number;
  /** The winnability level's name. */
  readonly winnability: string;
}

/** The rows of one group as the table shows them, under a header row unless `value` is `null`. */
export interface MyAccountRowGroup {
  /** What tracks the group: its value, or `all` for rows that are not grouped. */
  readonly id: string;
  /** The status or appetite the rows share, or `null` for rows that are not grouped. */
  readonly value: string | null;
  /** The translation key of the group's label; `null` when the data's own value is the label. */
  readonly labelKey: string | null;
  readonly rows: readonly MyAccountRow[];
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

/** The groupings of the Group menu (AC-DASH-15). `none` shows the rows ungrouped. */
export const GROUP_BYS = ['none', 'status', 'appetite'] as const;

/** What the rows can be grouped by. */
export type GroupBy = (typeof GROUP_BYS)[number];

/** The appetites the Appetite filter offers beside "All" (AC-DASH-13), in the order they show. */
export const APPETITE_FILTERS: readonly Appetite[] = ['High', 'Medium', 'Cautious'];

/**
 * What the person asked of the list: search term, filters, sort, grouping and page. `null` is
 * "All" or unsorted. These are the seven query params of AC-DASH-17.
 */
export interface MyAccountsQuery {
  /** The trimmed search term; empty when there is none. */
  readonly q: string;
  readonly status: StatusFilter | null;
  readonly appetite: Appetite | null;
  readonly sort: AccountSort | null;
  /** How the page's rows are grouped; done in the client over the rows shown (DEC-18). */
  readonly group: GroupBy;
  /** The page shown, counted from 1. */
  readonly page: number;
}

/** The query before the person has asked for anything. */
export const EMPTY_QUERY: MyAccountsQuery = {
  q: '',
  status: null,
  appetite: null,
  sort: null,
  group: 'none',
  page: 1,
};

/** The rows of one group under a group header; `value` is the status or appetite they share. */
export interface AccountGroup {
  /** The shared status or appetite, or `null` for the one group of ungrouped rows. */
  readonly value: string | null;
  readonly accounts: readonly Account[];
}

/** One choice of a filter select: its value (`null` is "All") and the translation key of its label. */
export interface FilterChoice<T> {
  readonly value: T;
  readonly labelKey: string;
}

/** Translated labels by their translation key. */
export type LabelsByKey = Readonly<Record<string, string>>;

/** What a request of the pipeline has reached. */
export type MyAccountsProgress =
  | { readonly kind: 'loading' }
  | { readonly kind: 'loaded'; readonly accounts: readonly Account[]; readonly total: number }
  | { readonly kind: 'failed' };

/** The pipeline's state: how far the latest request is, and the rows to show meanwhile. */
export interface MyAccountsPageState {
  readonly progress: MyAccountsProgress['kind'];
  readonly rows: readonly Account[];
  /** How many accounts match the query in all, from the `X-Total-Count` header. */
  readonly total: number;
  /** A request has ended, in success or failure, since the store started. */
  readonly loaded: boolean;
}

/** The parts of the query that the Mock API answers: the grouping is done in the client. */
export type MyAccountsRequest = Pick<
  MyAccountsQuery,
  'q' | 'status' | 'appetite' | 'sort' | 'page'
>;
