import { Injectable, computed, type Signal } from '@angular/core';

import type { Account, Policy } from '../../../api/generated';

/** The account the page shows and its policies, for the page's sections (AD-06). */
@Injectable()
export class AccountStore {
  /** The account the resolver loaded for the current route. */
  readonly account: Signal<Account> = computed(() => {
    throw new Error('not implemented');
  });

  /** The account's policies, unfiltered; empty until they load. */
  readonly policies: Signal<readonly Policy[]> = computed(() => {
    throw new Error('not implemented');
  });

  /** Whether the policies are loading. */
  readonly policiesLoading: Signal<boolean> = computed(() => {
    throw new Error('not implemented');
  });

  /** Whether the policies failed to load. */
  readonly policiesFailed: Signal<boolean> = computed(() => {
    throw new Error('not implemented');
  });

  /** Loads the policies again. */
  reloadPolicies(): void {
    throw new Error('not implemented');
  }
}
