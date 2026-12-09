import { computed, inject, Injectable } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { AccountsService } from '../../../api/generated';
import type { Account, Appetite } from '../../../api/generated';
import type { AccountSortField, SortOrder, StatusFilter } from '../models/my-accounts.model';

/** The accounts the My accounts table shows per page (AC-DASH-10). */
export const MY_ACCOUNTS_PAGE_SIZE = 10;

/**
 * The state of the Dashboard's My accounts card (AD-06): the accounts of the first page, loaded
 * through the generated client (AD-07).
 */
@Injectable()
export class MyAccountsStore {
  private readonly api = inject(AccountsService);

  private readonly page = rxResource({
    stream: () => this.api.listAccounts(1, MY_ACCOUNTS_PAGE_SIZE),
  });

  /** The accounts of the current page, in the Mock API's order. */
  readonly accounts = computed<readonly Account[]>(() =>
    this.page.hasValue() ? this.page.value() : [],
  );
  /** The page is waiting for its accounts. */
  readonly loading = this.page.isLoading;
  /** The accounts failed to load. */
  readonly failed = computed(() => this.page.status() === 'error');

  /** Searches the accounts for a term. */
  setSearch(_term: string): void {
    throw new Error('not implemented');
  }

  /** Filters by status; `null` shows every status. */
  setStatus(_status: StatusFilter | null): void {
    throw new Error('not implemented');
  }

  /** Filters by appetite; `null` shows every appetite. */
  setAppetite(_appetite: Appetite | null): void {
    throw new Error('not implemented');
  }

  /** Sorts by a field in a direction. */
  setSort(_field: AccountSortField, _order: SortOrder): void {
    throw new Error('not implemented');
  }

  /** Fetches the page again, after a failure. */
  reload(): void {
    this.page.reload();
  }
}
