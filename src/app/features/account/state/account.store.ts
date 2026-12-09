import { Injectable, computed, inject, type Signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';

import { PoliciesService, type Account, type Policy } from '@api/index';

import { ROUTE_ACCOUNT } from './account.tokens';

/**
 * The account the page shows and its policies, for the page's sections (AD-20). Provided by the
 * Account routes, so it is feature-scoped. The account comes from the resolver through the
 * route's data, so it follows the route to another account; the policies are fetched unfiltered,
 * `GET /policies?accountId=`.
 */
@Injectable()
export class AccountStore {
  private readonly policiesApi = inject(PoliciesService);

  /** The account the resolver loaded for the current route. */
  readonly account: Signal<Account> = toSignal(inject(ROUTE_ACCOUNT), { requireSync: true });

  private readonly policiesResource = rxResource({
    // Keyed on the account object: every resolve gives a new one, so a revisit fetches again.
    params: () => this.account(),
    stream: ({ params: account }) => this.policiesApi.listPolicies(account.id),
  });

  /** Whether the policies are loading. */
  readonly policiesLoading: Signal<boolean> = this.policiesResource.isLoading;

  /** The account's policies, unfiltered; empty until they load. */
  readonly policies: Signal<readonly Policy[]> = computed(() =>
    this.policiesResource.hasValue() ? this.policiesResource.value() : [],
  );

  /** Whether the policies failed to load. */
  readonly policiesFailed: Signal<boolean> = computed(
    () => this.policiesResource.status() === 'error',
  );

  /** Loads the policies again. */
  reloadPolicies(): void {
    this.policiesResource.reload();
  }
}
