import { DestroyRef, Injectable, computed, type Signal } from '@angular/core';

import type { Account, Appetite } from '@api/index';

import type { AccountFormValue } from '../components/account-form/models/account-form.model';
import type {
  AccountGroup,
  AccountSortField,
  GroupBy,
  SortOrder,
  StatusFilter,
} from '../models/my-accounts.model';
import type { AccountSaveOutcome } from './models/account-save.model';
import { MyAccountsMutations } from './my-accounts-mutations';
import { MyAccountsPageLoader } from './my-accounts-page-loader';
import { MyAccountsQueryState } from './my-accounts-query-state';
import { groupAccounts } from './my-accounts.store.utils';

/**
 * The state of the Dashboard's My accounts card (AD-20): one page of accounts for the person's
 * query. Search, filters, sort and page go to the Mock API as query params (AC-PERF-04) through
 * one `switchMap` pipeline, so a new query cancels the request in flight and only the latest
 * response is rendered (AC-DATA-10). The three concerns live in their own files and this store
 * is their one public face: the query and its address (`MyAccountsQueryState`), the loading
 * pipeline (`MyAccountsPageLoader`), and delete and save (`MyAccountsMutations`).
 */
@Injectable()
export class MyAccountsStore {
  private readonly queryState = new MyAccountsQueryState();
  private readonly pageLoader = new MyAccountsPageLoader(this.queryState);
  private readonly mutations = new MyAccountsMutations(this.queryState, this.pageLoader);

  /** What the person asked of the list. */
  readonly query = this.queryState.query;

  /**
   * The accounts of the current page, in the Mock API's order. While a new query is loading they
   * are still the previous query's, and a failure empties them.
   */
  readonly accounts: Signal<readonly Account[]> = this.pageLoader.current.asReadonly();
  /** A delete has taken the last row off a page the server still shows rows for (AC-MANAGE-13). */
  readonly emptiedByDelete = this.pageLoader.emptiedByDelete;
  /** The page is waiting for its accounts, or for the page that replaces an emptied one. */
  readonly loading = this.pageLoader.loading;
  /** The first response, a failure included, has arrived. */
  readonly hasLoaded = this.pageLoader.hasLoaded;
  /** The accounts failed to load. */
  readonly failed = this.pageLoader.failed;
  /** The number of pages the query has, from the `X-Total-Count` of the response (AC-DASH-16). */
  readonly pageCount: Signal<number> = this.pageLoader.pageCount;

  /**
   * The page's rows in groups, each with the status or appetite its rows share; ungrouped rows
   * are one group without a value (AC-DASH-15).
   */
  readonly groups: Signal<readonly AccountGroup[]> = computed(() =>
    groupAccounts(this.accounts(), this.query().group),
  );

  /**
   * Follows the address, and writes the query to it, for as long as the card that calls this
   * lives (AD-20).
   */
  followAddress(card: DestroyRef): void {
    this.queryState.followAddress(card);
  }

  /** Searches the accounts for a term; the first page shows (AC-DASH-17). */
  setSearch(term: string): void {
    this.queryState.setSearch(term);
  }

  /** Filters by status, `null` for every status; the first page shows (AC-DASH-17). */
  setStatus(status: StatusFilter | null): void {
    this.queryState.setStatus(status);
  }

  /** Filters by appetite, `null` for every appetite; the first page shows (AC-DASH-17). */
  setAppetite(appetite: Appetite | null): void {
    this.queryState.setAppetite(appetite);
  }

  /** Sorts by a field in a direction; the first page shows (AC-DASH-17). */
  setSort(field: AccountSortField, order: SortOrder): void {
    this.queryState.setSort(field, order);
  }

  /** Shows a page, counted from 1. */
  setPage(page: number): void {
    this.queryState.setPage(page);
  }

  /** Clears the search and both filters and shows the first page; sort and grouping stay (AC-DASH-20). */
  clearFilters(): void {
    this.queryState.clearFilters();
  }

  /** Groups the page's rows by status or appetite, or not at all (AC-DASH-15). */
  setGroup(group: GroupBy): void {
    this.queryState.setGroup(group);
  }

  /** Fetches the page again, after a failure. */
  reload(): void {
    this.queryState.retry();
  }

  /** Takes the account off the page and deletes it, putting it back when that fails (AC-MANAGE-13). */
  deleteAccount(id: number): void {
    this.mutations.deleteAccount(id);
  }

  /** Saves a new account, or the changes to `editing`; a refusal ends as an outcome (AC-MANAGE-09). */
  saveAccount(value: AccountFormValue, editing: Account | null): Promise<AccountSaveOutcome> {
    return this.mutations.saveAccount(value, editing);
  }
}
