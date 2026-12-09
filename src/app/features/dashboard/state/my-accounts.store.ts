import { computed, inject, Injectable } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { AccountsService } from '../../../api/generated';
import type { Account } from '../../../api/generated';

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

  /** Fetches the page again, after a failure. */
  reload(): void {
    this.page.reload();
  }
}
