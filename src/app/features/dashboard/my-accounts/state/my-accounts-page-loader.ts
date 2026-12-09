import { computed, inject, linkedSignal, type Signal, type WritableSignal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, scan, startWith, switchMap, tap, type Observable } from 'rxjs';

import { AccountsService, type Account } from '@api/index';

import type {
  MyAccountsPageState,
  MyAccountsProgress,
  MyAccountsRequest,
} from '../models/my-accounts.model';
import type { MyAccountsQueryState } from './my-accounts-query-state';
import {
  FIRST_PAGE,
  INITIAL_PAGE_STATE,
  MY_ACCOUNTS_PAGE_SIZE,
  TOTAL_COUNT_HEADER,
} from './my-accounts.store.constants';
import { nextPageState } from './my-accounts.store.utils';

/**
 * The loading pipeline of the My accounts list: one page of accounts for the query, asked of the
 * Mock API through one `switchMap`, so a new query cancels the request in flight and only the
 * latest response is rendered. The pipeline enters the state through `toSignal`.
 *
 * Built by its store in a field initialiser: it calls `inject()`, so it needs that injection context.
 */
export class MyAccountsPageLoader {
  private readonly api = inject(AccountsService);

  private readonly page: Signal<MyAccountsPageState>;

  /**
   * The accounts of the current page. Writable so that a delete can take its row off before the
   * server answers: the page's rows replace it only when they are new rows, and while the page
   * loads again it keeps what it holds.
   */
  readonly current: WritableSignal<readonly Account[]> = linkedSignal<
    readonly Account[],
    readonly Account[]
  >({
    source: () => this.page().rows,
    computation: (rows, previous) => (previous?.source === rows ? previous.value : rows),
  });

  /** The page's rows as the server last sent them, which a failed delete puts back. */
  readonly sourceRows: Signal<readonly Account[]> = computed(() => this.page().rows);

  /**
   * A delete has taken the last row off a page the server still shows rows for: the page is
   * empty only until the delete fails (the row comes back) or the previous page arrives, so it
   * isn't a page without matches.
   */
  readonly emptiedByDelete = computed(
    () => this.current().length === 0 && this.page().rows.length > 0,
  );
  /** The page is waiting for its accounts, or for the page that replaces an emptied one. */
  readonly loading = computed(() => this.page().progress === 'loading' || this.emptiedByDelete());
  /** The first response, a failure included, has arrived. */
  readonly hasLoaded = computed(() => this.page().loaded);
  /** The accounts failed to load. */
  readonly failed = computed(() => this.page().progress === 'failed');
  /** The number of pages the query has, from the `X-Total-Count` of the response. */
  readonly pageCount: Signal<number> = computed(() =>
    Math.max(1, Math.ceil(this.page().total / MY_ACCOUNTS_PAGE_SIZE)),
  );

  constructor(private readonly query: MyAccountsQueryState) {
    this.page = toSignal(
      toObservable(this.query.request).pipe(
        switchMap((request) => this.fetch(request)),
        scan(nextPageState, INITIAL_PAGE_STATE),
      ),
      { initialValue: INITIAL_PAGE_STATE },
    );
  }

  private fetch(request: MyAccountsRequest): Observable<MyAccountsProgress> {
    return this.api
      .listAccounts(
        request.page,
        MY_ACCOUNTS_PAGE_SIZE,
        request.sort?.field,
        request.sort?.order,
        request.q === '' ? undefined : request.q,
        request.status ?? undefined,
        request.appetite ?? undefined,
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
          if (request.page > lastPage) this.query.setPage(lastPage);
        }),
        map(({ accounts, total, lastPage }): MyAccountsProgress =>
          // Until the last page's rows arrive the page stays in its loading state.
          request.page > lastPage ? { kind: 'loading' } : { kind: 'loaded', accounts, total },
        ),
        catchError(() => of<MyAccountsProgress>({ kind: 'failed' })),
        // The page shows its loading state from the moment the query changes.
        startWith<MyAccountsProgress, [MyAccountsProgress]>({ kind: 'loading' }),
      );
  }
}
