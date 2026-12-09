import { computed, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';

import type { Appetite } from '@api/index';

import {
  EMPTY_QUERY,
  type AccountSortField,
  type GroupBy,
  type MyAccountsQuery,
  type SortOrder,
  type StatusFilter,
} from '../models/my-accounts.model';
import { paramsOfQuery, queryOfParams, sameQuery } from '../my-accounts-query-params.utils';
import { FIRST_PAGE } from './my-accounts.store.constants';
import { sameRequest } from './my-accounts.store.utils';

/**
 * What the person asked of the My accounts list, and where it lives: the address holds the query,
 * so a reload restores it, and every change of the query goes back to the address.
 *
 * Built by its store in a field initialiser: it calls `inject()`, so it needs that injection context.
 */
export class MyAccountsQueryState {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** The query starts as the address holds it, so a reload restores the state. */
  private readonly queryState = signal<MyAccountsQuery>(
    queryOfParams(this.route.snapshot.queryParamMap),
  );
  /** Counts the retries, so that the same query can be asked again after a failure. */
  private readonly attempt = signal(0);
  /** The address's query params, which change when anything else navigates. */
  private readonly addressParams = toSignal(this.route.queryParamMap, { requireSync: true });
  /** Whether a card is showing the list, or none has been asked yet (AD-20). */
  private readonly following = signal(true);
  /** The query last written to the address, which the address answers with in a moment. */
  private lastWritten = this.queryState();

  /** What the person asked of the list. */
  readonly query = this.queryState.asReadonly();

  /** The query with the retry count: a new value is a new request to the Mock API. */
  readonly request = computed(() => ({ ...this.queryState(), attempt: this.attempt() }), {
    equal: sameRequest,
  });

  constructor() {
    this.readAddress();
    this.writeAddress();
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

  /** Searches the accounts for a term; the first page shows. */
  setSearch(term: string): void {
    this.queryState.update((query) =>
      query.q === term ? query : { ...query, q: term, page: FIRST_PAGE },
    );
  }

  /** Filters by status, `null` for every status; the first page shows. */
  setStatus(status: StatusFilter | null): void {
    this.queryState.update((query) =>
      query.status === status ? query : { ...query, status, page: FIRST_PAGE },
    );
  }

  /** Filters by appetite, `null` for every appetite; the first page shows. */
  setAppetite(appetite: Appetite | null): void {
    this.queryState.update((query) =>
      query.appetite === appetite ? query : { ...query, appetite, page: FIRST_PAGE },
    );
  }

  /** Sorts by a field in a direction; the first page shows. */
  setSort(field: AccountSortField, order: SortOrder): void {
    this.queryState.update((query) =>
      query.sort?.field === field && query.sort.order === order
        ? query
        : { ...query, sort: { field, order }, page: FIRST_PAGE },
    );
  }

  /** Shows a page, counted from 1. */
  setPage(page: number): void {
    const wanted = Math.max(FIRST_PAGE, Math.trunc(page));
    this.queryState.update((query) => (query.page === wanted ? query : { ...query, page: wanted }));
  }

  /** Clears the search and both filters and shows the first page; sort and grouping stay. */
  clearFilters(): void {
    this.queryState.update((query) => ({
      ...query,
      q: EMPTY_QUERY.q,
      status: EMPTY_QUERY.status,
      appetite: EMPTY_QUERY.appetite,
      page: EMPTY_QUERY.page,
    }));
  }

  /** Groups the page's rows by status or appetite, or not at all. */
  setGroup(group: GroupBy): void {
    this.queryState.update((query) => (query.group === group ? query : { ...query, group }));
  }

  /** Asks again for the same query, after a failure. */
  retry(): void {
    this.attempt.update((count) => count + 1);
  }

  /**
   * The address is the state's home: a navigation that isn't the store's own, such as the header
   * search or a link to `/dashboard#my-accounts`, sets the query it holds.
   */
  private readAddress(): void {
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
  }

  /**
   * Every change of the query goes to the address, which replaces the current entry so that Back
   * leaves the page. The other query params stay, such as the work queue's tab.
   */
  private writeAddress(): void {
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
}
