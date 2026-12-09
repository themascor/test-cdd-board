import { HttpContext, HttpErrorResponse } from '@angular/common/http';
import {
  computed,
  DestroyRef,
  effect,
  inject,
  Injectable,
  linkedSignal,
  signal,
  untracked,
  type Signal,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import {
  catchError,
  firstValueFrom,
  map,
  of,
  scan,
  startWith,
  switchMap,
  tap,
  type Observable,
} from 'rxjs';

import { AccountsService } from '@api/index';
import type { Account, Appetite } from '@api/index';
import { ReferenceDataService } from '@core/data/reference-data.service';
import { SKIP_ERROR_TOAST } from '@core/http/error-toast/error-toast.tokens';
import { RESOURCE_VERSION } from '@core/http/if-match/if-match.tokens';
import { ToastService } from '@shared/components/toast/toast.service';

import type { AccountFormValue } from '../components/account-form/models/account-form.model';

import {
  APPETITE_FILTERS,
  EMPTY_QUERY,
  STATUS_FILTERS,
  type AccountGroup,
  type GroupBy,
  type MyAccountsPageState,
  type MyAccountsProgress,
  type MyAccountsRequest,
  type AccountSortField,
  type MyAccountsQuery,
  type SortOrder,
  type StatusFilter,
} from '../models/my-accounts.model';
import { ACCOUNT_DELETED_TOAST_KEY } from '../my-accounts.constants';
import { paramsOfQuery, queryOfParams, sameQuery } from '../my-accounts-query-params.utils';
import type { AccountSaveOutcome } from './models/account-save.model';
import {
  ACCOUNT_ADDED_TOAST_KEY,
  ACCOUNT_UPDATED_TOAST_KEY,
  HTTP_BAD_REQUEST,
  HTTP_CONFLICT,
  HTTP_PRECONDITION_FAILED,
} from './my-accounts.store.constants';

/** The accounts the My accounts table shows per page (AC-DASH-10). */
export const MY_ACCOUNTS_PAGE_SIZE = 10;

const FIRST_PAGE = 1;

const INITIAL_STATE: MyAccountsPageState = {
  progress: 'loading',
  rows: [],
  total: 0,
  loaded: false,
};

function sameRequest(
  a: MyAccountsRequest & { attempt: number },
  b: MyAccountsRequest & { attempt: number },
): boolean {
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

/** The message the server gave for each field of a 400, or `null` when it gave none. */
function refusedFieldsOf(body: unknown): Readonly<Record<string, string>> | null {
  if (typeof body !== 'object' || body === null || !('fields' in body)) return null;
  const { fields } = body;
  if (typeof fields !== 'object' || fields === null) return null;
  return Object.fromEntries(
    Object.entries(fields).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  );
}

/** What a failed save was: the status says whether the form can mark something (AC-MANAGE-09). */
function saveOutcomeOf(error: unknown): AccountSaveOutcome {
  if (!(error instanceof HttpErrorResponse)) return { kind: 'failed' };
  if (error.status === HTTP_CONFLICT) return { kind: 'numberTaken' };
  if (error.status === HTTP_PRECONDITION_FAILED) return { kind: 'changedElsewhere' };
  const fields = error.status === HTTP_BAD_REQUEST ? refusedFieldsOf(error.error) : null;
  return fields ? { kind: 'invalid', fields } : { kind: 'failed' };
}

/** The header that carries the number of accounts the query matches in all (AC-DASH-16). */
const TOTAL_COUNT_HEADER = 'X-Total-Count';

/**
 * The state of the Dashboard's My accounts card (AD-20): one page of accounts for the person's
 * query. Search, filters, sort and page go to the Mock API as query params (AC-PERF-04) through
 * one `switchMap` pipeline, so a new query cancels the request in flight and only the latest
 * response is rendered (AC-DATA-10). The pipeline enters the store through `toSignal`.
 */
@Injectable()
export class MyAccountsStore {
  private readonly api = inject(AccountsService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toasts = inject(ToastService);
  private readonly referenceData = inject(ReferenceDataService);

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
        (previous: MyAccountsPageState, progress): MyAccountsPageState => ({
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

  // Writable so that a delete can take its row off before the server answers. The page's rows
  // replace it only when they are new rows: while the page loads again it keeps what it holds.
  private readonly current = linkedSignal<readonly Account[], readonly Account[]>({
    source: () => this.page().rows,
    computation: (rows, previous) => (previous?.source === rows ? previous.value : rows),
  });

  /** The address's query params, which change when anything else navigates (AC-DASH-17). */
  private readonly addressParams = toSignal(this.route.queryParamMap, { requireSync: true });
  /** Whether a card is showing the list, or none has been asked yet (AD-20). */
  private readonly following = signal(true);
  /** The query last written to the address, which the address answers with in a moment. */
  private lastWritten = this.queryState();

  constructor() {
    // The address is the state's home: a navigation that isn't the store's own, such as the
    // header search or a link to `/dashboard#my-accounts`, sets the query it holds.
    effect(() => {
      const fromAddress = queryOfParams(this.addressParams());
      const following = this.following();
      untracked(() => {
        if (!following) return;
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
      const following = this.following();
      untracked(() => {
        if (!following) return;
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

  /**
   * Follows the address, and writes the query to it, for as long as the card that calls this
   * lives. The store lives with the Dashboard route, so between two cards it leaves the address
   * alone (AD-20). The query is the address's again each time a card comes back.
   */
  followAddress(card: DestroyRef): void {
    const fromAddress = queryOfParams(this.route.snapshot.queryParamMap);
    if (!sameQuery(fromAddress, this.queryState())) this.queryState.set(fromAddress);
    this.lastWritten = this.queryState();
    this.following.set(true);
    card.onDestroy(() => {
      this.following.set(false);
    });
  }

  /** What the person asked of the list. */
  readonly query = this.queryState.asReadonly();

  /**
   * The accounts of the current page, in the Mock API's order. While a new query is loading they
   * are still the previous query's, and a failure empties them.
   */
  readonly accounts: Signal<readonly Account[]> = this.current.asReadonly();
  /**
   * A delete has taken the last row off a page the server still shows rows for: the page is
   * empty only until the delete fails (the row comes back) or the previous page arrives, so it
   * isn't a page without matches (AC-MANAGE-13).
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

  /**
   * Takes the account off the page at once and deletes it with the version it was read at
   * (AC-MANAGE-13). On success the page is fetched again, the previous page when this one has no
   * rows left, and the shared work queue is too (AC-MANAGE-14, DEC-46). On failure the row comes
   * back, and the central error toast says why. An account that isn't on the page is left alone.
   */
  deleteAccount(id: number): void {
    const target = this.current().find((account) => account.id === id);
    if (!target) return;
    const source = this.page().rows;
    this.current.update((rows) => rows.filter((account) => account.id !== id));
    this.api
      .deleteAccount(id, 'body', {
        context: new HttpContext().set(RESOURCE_VERSION, target.version),
      })
      .subscribe({
        next: () => {
          this.afterDelete();
        },
        error: () => {
          this.restore(source, id);
        },
      });
  }

  /**
   * Saves an account (AC-MANAGE-09 to AC-MANAGE-11): a new one when `editing` is `null`, else the
   * changes to `editing`. The request shows its errors on the form, so the central error toast
   * stays away (AD-24); a refusal ends as an outcome, never as a thrown error, and leaves the
   * page as it was.
   */
  async saveAccount(value: AccountFormValue, editing: Account | null): Promise<AccountSaveOutcome> {
    try {
      if (editing) await this.updateAccount(value, editing);
      else await this.createAccount(value);
      return { kind: 'saved' };
    } catch (error) {
      return saveOutcomeOf(error);
    }
  }

  /** Adds the account, then fetches the current page again so the table shows it (AC-MANAGE-10). */
  private async createAccount(value: AccountFormValue): Promise<void> {
    const context = new HttpContext().set(SKIP_ERROR_TOAST, true);
    await firstValueFrom(this.api.createAccount(value, 'body', { context }));
    this.toasts.show(ACCOUNT_ADDED_TOAST_KEY, 'success');
    this.reload();
  }

  /**
   * The row shows the change at once and the answer replaces it; the page isn't fetched again
   * (DEC-45). The version the account was read at goes with the request (AD-12). On a failure the
   * row goes back to what it was, unless the page has been replaced meanwhile.
   */
  private async updateAccount(value: AccountFormValue, editing: Account): Promise<void> {
    const context = new HttpContext()
      .set(SKIP_ERROR_TOAST, true)
      .set(RESOURCE_VERSION, editing.version);
    const before = this.current().find((row) => row.id === editing.id);
    const shown: Account = { ...editing, ...value };
    this.current.update((rows) => rows.map((row) => (row.id === editing.id ? shown : row)));
    try {
      const saved = await firstValueFrom(
        this.api.updateAccount(editing.id, value, 'body', { context }),
      );
      this.current.update((rows) => rows.map((row) => (row === shown ? saved : row)));
    } catch (error) {
      if (before) this.current.update((rows) => rows.map((row) => (row === shown ? before : row)));
      throw error;
    }
    this.toasts.show(ACCOUNT_UPDATED_TOAST_KEY, 'success');
  }

  private afterDelete(): void {
    this.toasts.show(ACCOUNT_DELETED_TOAST_KEY, 'success');
    this.referenceData.reloadWorkQueue();
    const { page } = this.queryState();
    if (this.current().length === 0 && page > FIRST_PAGE) {
      this.setPage(page - 1);
    } else {
      this.reload();
    }
  }

  /** Puts a row back in its place, unless the page it was on has been replaced meanwhile. */
  private restore(source: readonly Account[], id: number): void {
    if (this.page().rows !== source) return;
    const present = new Set(this.current().map((account) => account.id)).add(id);
    this.current.set(source.filter((account) => present.has(account.id)));
  }

  /** Fetches the page again, after a failure. */
  reload(): void {
    this.attempt.update((n) => n + 1);
  }

  private fetch(query: MyAccountsRequest): Observable<MyAccountsProgress> {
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
        map(({ accounts, total, lastPage }): MyAccountsProgress =>
          // Until the last page's rows arrive the page stays in its loading state.
          query.page > lastPage ? { kind: 'loading' } : { kind: 'loaded', accounts, total },
        ),
        catchError(() => of<MyAccountsProgress>({ kind: 'failed' })),
        // The page shows its loading state from the moment the query changes.
        startWith<MyAccountsProgress, [MyAccountsProgress]>({ kind: 'loading' }),
      );
  }
}
