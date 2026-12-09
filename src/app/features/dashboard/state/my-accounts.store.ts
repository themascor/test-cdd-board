import {
  computed,
  effect,
  inject,
  Injectable,
  signal,
  untracked,
  type Signal,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, map, of, scan, startWith, switchMap, tap, type Observable } from 'rxjs';

import { AccountsService } from '../../../api/generated';
import type { Account, Appetite } from '../../../api/generated';
import {
  APPETITE_FILTERS,
  EMPTY_QUERY,
  STATUS_FILTERS,
  type AccountGroup,
  type GroupBy,
  type AccountSortField,
  type MyAccountsQuery,
  type SortOrder,
  type StatusFilter,
} from '../my-accounts/models/my-accounts.model';
import { paramsOfQuery, queryOfParams, sameQuery } from '../my-accounts/my-accounts-query-params';

/** The accounts the My accounts table shows per page (AC-DASH-10). */
export const MY_ACCOUNTS_PAGE_SIZE = 10;

const FIRST_PAGE = 1;

/** What a request of the pipeline has reached. */
type Progress =
  | { readonly kind: 'loading' }
  | { readonly kind: 'loaded'; readonly accounts: readonly Account[]; readonly total: number }
  | { readonly kind: 'failed' };

/** The pipeline's state: how far the latest request is, and the rows to show meanwhile. */
interface PageState {
  readonly progress: Progress['kind'];
  readonly rows: readonly Account[];
  /** How many accounts match the query in all, from the `X-Total-Count` header. */
  readonly total: number;
  /** A request has ended, in success or failure, since the store started. */
  readonly loaded: boolean;
}

const INITIAL_STATE: PageState = { progress: 'loading', rows: [], total: 0, loaded: false };

/** The parts of the query that the Mock API answers: the grouping is done in the client. */
type Request = Pick<MyAccountsQuery, 'q' | 'status' | 'appetite' | 'sort' | 'page'>;

function sameRequest(a: Request & { attempt: number }, b: Request & { attempt: number }): boolean {
  return (
    a.q === b.q &&
    a.status === b.status &&
    a.appetite === b.appetite &&
    a.sort?.field === b.sort?.field &&
    a.sort?.order === b.sort?.order &&
    a.page === b.page &&
    a.attempt === b.attempt
  );
}

/** The values a grouping has, in the order its groups show: the filters' order. */
const GROUP_ORDERS: Readonly<Record<Exclude<GroupBy, 'none'>, readonly string[]>> = {
  status: STATUS_FILTERS,
  appetite: APPETITE_FILTERS,
};

/**
 * Puts the rows under their status or appetite, keeping their order within a group. The groups
 * come in the filters' order, with a value the filters don't know after them; empty groups are
 * left out (AC-DASH-15).
 */
function groupAccounts(accounts: readonly Account[], by: GroupBy): readonly AccountGroup[] {
  if (accounts.length === 0) return [];
  if (by === 'none') return [{ value: null, accounts }];
  const byValue = new Map<string, Account[]>(GROUP_ORDERS[by].map((value) => [value, []]));
  for (const account of accounts) {
    const value = account[by];
    const members = byValue.get(value);
    if (members) members.push(account);
    else byValue.set(value, [account]);
  }
  return [...byValue]
    .filter(([, members]) => members.length > 0)
    .map(([value, members]) => ({ value, accounts: members }));
}

/** The header that carries the number of accounts the query matches in all (AC-DASH-16). */
const TOTAL_COUNT_HEADER = 'X-Total-Count';

/**
 * The state of the Dashboard's My accounts card (AD-06): one page of accounts for the person's
 * query. Search, filters, sort and page go to the Mock API as query params (AC-PERF-04) through
 * one `switchMap` pipeline, so a new query cancels the request in flight and only the latest
 * response is rendered (AC-DATA-10). The pipeline enters the store through `toSignal`.
 */
@Injectable()
export class MyAccountsStore {
  private readonly api = inject(AccountsService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** The query starts as the address holds it, so a reload restores the state (AC-DASH-17). */
  private readonly queryState = signal<MyAccountsQuery>(
    queryOfParams(this.route.snapshot.queryParamMap),
  );
  /** Counts the retries, so that the same query can be asked again after a failure. */
  private readonly attempt = signal(0);

  private readonly page = toSignal(
    toObservable(
      computed(() => ({ ...this.queryState(), attempt: this.attempt() }), { equal: sameRequest }),
    ).pipe(
      switchMap((request) => this.fetch(request)),
      // Keeps the previous query's rows while the next one loads; a failure empties them.
      scan(
        (previous: PageState, progress): PageState => ({
          progress: progress.kind,
          loaded: previous.loaded || progress.kind !== 'loading',
          rows:
            progress.kind === 'loaded'
              ? progress.accounts
              : progress.kind === 'failed'
                ? []
                : previous.rows,
          total:
            progress.kind === 'loaded'
              ? progress.total
              : progress.kind === 'failed'
                ? 0
                : previous.total,
        }),
        INITIAL_STATE,
      ),
    ),
    { initialValue: INITIAL_STATE },
  );

  /** The address's query params, which change when anything else navigates (AC-DASH-17). */
  private readonly addressParams = toSignal(this.route.queryParamMap, { requireSync: true });
  /** The query last written to the address, which the address answers with in a moment. */
  private lastWritten = this.queryState();

  constructor() {
    // The address is the state's home: a navigation that isn't the store's own, such as the
    // header search or a link to `/dashboard#my-accounts`, sets the query it holds.
    effect(() => {
      const fromAddress = queryOfParams(this.addressParams());
      untracked(() => {
        // The address answering an earlier write isn't news, and it must not undo a newer change.
        if (
          !sameQuery(fromAddress, this.queryState()) &&
          !sameQuery(fromAddress, this.lastWritten)
        ) {
          this.queryState.set(fromAddress);
        }
      });
    });
    // Every change of the query goes to the address, which replaces the current entry so that
    // Back leaves the page. The other query params stay, such as the work queue's tab.
    effect(() => {
      const query = this.queryState();
      const queryParams = paramsOfQuery(query);
      untracked(() => {
        this.lastWritten = query;
        void this.router.navigate([], {
          relativeTo: this.route,
          queryParams,
          queryParamsHandling: 'merge',
          replaceUrl: true,
          // The `#my-accounts` the Accounts tab links to stays in the address.
          preserveFragment: true,
          // The router would scroll to the top after the navigation, away from the card.
          scroll: 'manual',
        });
      });
    });
  }

  /** What the person asked of the list. */
  readonly query = this.queryState.asReadonly();

  /**
   * The accounts of the current page, in the Mock API's order. While a new query is loading they
   * are still the previous query's, and a failure empties them.
   */
  readonly accounts = computed(() => this.page().rows);
  /** The page is waiting for its accounts. */
  readonly loading = computed(() => this.page().progress === 'loading');
  /** The first response, a failure included, has arrived. */
  readonly hasLoaded = computed(() => this.page().loaded);
  /** The accounts failed to load. */
  readonly failed = computed(() => this.page().progress === 'failed');

  /** Searches the accounts for a term; the first page shows (AC-DASH-17). */
  setSearch(term: string): void {
    this.queryState.update((query) =>
      query.q === term ? query : { ...query, q: term, page: FIRST_PAGE },
    );
  }

  /** Filters by status, `null` for every status; the first page shows (AC-DASH-17). */
  setStatus(status: StatusFilter | null): void {
    this.queryState.update((query) =>
      query.status === status ? query : { ...query, status, page: FIRST_PAGE },
    );
  }

  /** Filters by appetite, `null` for every appetite; the first page shows (AC-DASH-17). */
  setAppetite(appetite: Appetite | null): void {
    this.queryState.update((query) =>
      query.appetite === appetite ? query : { ...query, appetite, page: FIRST_PAGE },
    );
  }

  /** Sorts by a field in a direction; the first page shows (AC-DASH-17). */
  setSort(field: AccountSortField, order: SortOrder): void {
    this.queryState.update((query) =>
      query.sort?.field === field && query.sort.order === order
        ? query
        : { ...query, sort: { field, order }, page: FIRST_PAGE },
    );
  }

  /** The number of pages the query has, from the `X-Total-Count` of the response (AC-DASH-16). */
  readonly pageCount: Signal<number> = computed(() =>
    Math.max(1, Math.ceil(this.page().total / MY_ACCOUNTS_PAGE_SIZE)),
  );

  /** Shows a page, counted from 1. */
  setPage(page: number): void {
    const wanted = Math.max(FIRST_PAGE, Math.trunc(page));
    this.queryState.update((query) => (query.page === wanted ? query : { ...query, page: wanted }));
  }

  /** Clears the search and both filters and shows the first page; sort and grouping stay (AC-DASH-20). */
  clearFilters(): void {
    this.queryState.update((query) => ({
      ...query,
      q: EMPTY_QUERY.q,
      status: EMPTY_QUERY.status,
      appetite: EMPTY_QUERY.appetite,
      page: EMPTY_QUERY.page,
    }));
  }

  /** Groups the page's rows by status or appetite, or not at all (AC-DASH-15). */
  setGroup(group: GroupBy): void {
    this.queryState.update((query) => (query.group === group ? query : { ...query, group }));
  }

  /**
   * The page's rows in groups, each with the status or appetite its rows share; ungrouped rows
   * are one group without a value (AC-DASH-15).
   */
  readonly groups: Signal<readonly AccountGroup[]> = computed(() =>
    groupAccounts(this.accounts(), this.queryState().group),
  );

  /** Fetches the page again, after a failure. */
  reload(): void {
    this.attempt.update((n) => n + 1);
  }

  private fetch(query: Request): Observable<Progress> {
    return this.api
      .listAccounts(
        query.page,
        MY_ACCOUNTS_PAGE_SIZE,
        query.sort?.field,
        query.sort?.order,
        query.q === '' ? undefined : query.q,
        query.status ?? undefined,
        query.appetite ?? undefined,
        'response',
      )
      .pipe(
        map((response) => {
          const accounts = response.body ?? [];
          const total = Number(response.headers.get(TOTAL_COUNT_HEADER) ?? accounts.length);
          return {
            accounts,
            total,
            lastPage: Math.max(FIRST_PAGE, Math.ceil(total / MY_ACCOUNTS_PAGE_SIZE)),
          };
        }),
        // The one side effect of the pipeline: a page past the end, such as one from a stale
        // address, becomes the last page, which the query then fetches.
        tap(({ lastPage }) => {
          if (query.page > lastPage) this.setPage(lastPage);
        }),
        map(({ accounts, total, lastPage }): Progress =>
          // Until the last page's rows arrive the page stays in its loading state.
          query.page > lastPage ? { kind: 'loading' } : { kind: 'loaded', accounts, total },
        ),
        catchError(() => of<Progress>({ kind: 'failed' })),
        // The page shows its loading state from the moment the query changes.
        startWith<Progress, [Progress]>({ kind: 'loading' }),
      );
  }
}
