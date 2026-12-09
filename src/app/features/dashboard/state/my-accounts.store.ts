import { computed, Injectable } from '@angular/core';

import type { Account } from '../../../api/generated';

/** The accounts the My accounts table shows per page (AC-DASH-10). */
export const MY_ACCOUNTS_PAGE_SIZE = 10;

/**
 * The state of the Dashboard's My accounts card (AD-06): the accounts of the first page, loaded
 * through the generated client.
 */
@Injectable()
export class MyAccountsStore {
  /** The accounts of the current page, in the Mock API's order. */
  readonly accounts = computed<readonly Account[]>(() => {
    throw new Error('not implemented');
  });
  /** The page is waiting for its accounts. */
  readonly loading = computed(() => false);
  /** The accounts failed to load. */
  readonly failed = computed(() => false);

  /** Fetches the page again, after a failure. */
  reload(): void {
    throw new Error('not implemented');
  }
}
