import { computed, inject, Injectable, signal, type Signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, scan, startWith, switchMap, type Observable } from 'rxjs';

import { AccountsService } from '../../../api/generated';
import type { Account, Appetite } from '../../../api/generated';
import {
  EMPTY_QUERY,
  type AccountSortField,
  type MyAccountsQuery,
  type SortOrder,
  type StatusFilter,
} from '../my-accounts/models/my-accounts.model';

/** The accounts the My accounts table shows per page (AC-DASH-10). */
export const MY_ACCOUNTS_PAGE_SIZE = 10;

/** What a request of the pipeline has reached. */
type Progress =
  | { readonly kind: 'loading' }
  | { readonly kind: 'loaded'; readonly accounts: readonly Account[] }
  | { readonly kind: 'failed' };

/** The pipeline's state: how far the latest request is, and the rows to show meanwhile. */
interface PageState {
  readonly progress: Progress['kind'];
  readonly rows: readonly Account[];
  /** A request has ended, in success or failure, since the store started. */
  readonly loaded: boolean;
}

const INITIAL_STATE: PageState = { progress: 'loading', rows: [], loaded: false };

/**
 * The state of the Dashboard's My accounts card (AD-06): the accounts of the first page for the
 * person's query. Search, filters and sort go to the Mock API as query params (AC-PERF-04) through
 * one `switchMap` pipeline, so a new query cancels the request in flight and only the latest
 * response is rendered (AC-DATA-10). The pipeline enters the store through `toSignal`.
 */
@Injectable()
export class MyAccountsStore {
  private readonly api = inject(AccountsService);

  private readonly queryState = signal<MyAccountsQuery>(EMPTY_QUERY);
  /** Counts the retries, so that the same query can be asked again after a failure. */
  private readonly attempt = signal(0);

  private readonly page = toSignal(
    toObservable(computed(() => ({ query: this.queryState(), attempt: this.attempt() }))).pipe(
      switchMap(({ query }) => this.fetch(query)),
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
        }),
        INITIAL_STATE,
      ),
    ),
    { initialValue: INITIAL_STATE },
  );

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

  /** Searches the accounts for a term. */
  setSearch(term: string): void {
    this.queryState.update((query) => (query.q === term ? query : { ...query, q: term }));
  }

  /** Filters by status; `null` shows every status. */
  setStatus(status: StatusFilter | null): void {
    this.queryState.update((query) => (query.status === status ? query : { ...query, status }));
  }

  /** Filters by appetite; `null` shows every appetite. */
  setAppetite(appetite: Appetite | null): void {
    this.queryState.update((query) =>
      query.appetite === appetite ? query : { ...query, appetite },
    );
  }

  /** Sorts by a field in a direction. */
  setSort(field: AccountSortField, order: SortOrder): void {
    this.queryState.update((query) =>
      query.sort?.field === field && query.sort.order === order
        ? query
        : { ...query, sort: { field, order } },
    );
  }

  /** The number of pages the query has, from the `X-Total-Count` of the response (AC-DASH-16). */
  readonly pageCount: Signal<number> = computed(() => {
    throw new Error('not implemented');
  });

  /** Shows a page, counted from 1. */
  setPage(_page: number): void {
    throw new Error('not implemented');
  }

  /** Fetches the page again, after a failure. */
  reload(): void {
    this.attempt.update((n) => n + 1);
  }

  private fetch(query: MyAccountsQuery): Observable<Progress> {
    return this.api
      .listAccounts(
        1,
        MY_ACCOUNTS_PAGE_SIZE,
        query.sort?.field,
        query.sort?.order,
        query.q === '' ? undefined : query.q,
        query.status ?? undefined,
        query.appetite ?? undefined,
      )
      .pipe(
        map((accounts): Progress => ({ kind: 'loaded', accounts })),
        catchError(() => of<Progress>({ kind: 'failed' })),
        // The page shows its loading state from the moment the query changes.
        startWith<Progress, [Progress]>({ kind: 'loading' }),
      );
  }
}
