import { Injectable, computed, inject, type Signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';

import { PoliciesService, type Account, type Policy } from '../../../api/generated';

/** The key under which the resolver puts the account in the route's data. */
const ACCOUNT_DATA_KEY = 'account';

/**
 * The account the page shows and its policies, for the page's sections (AD-06). Provided by the
 * Account page. The account comes from the resolver through the route's data, so it follows the
 * route to another account; the policies are fetched unfiltered, `GET /policies?accountId=`.
 */
@Injectable()
export class AccountStore {
  private readonly policiesApi = inject(PoliciesService);

  /** The account the resolver loaded for the current route. */
  readonly account: Signal<Account> = toSignal(
    inject(ActivatedRoute).data.pipe(map((data) => data[ACCOUNT_DATA_KEY] as Account)),
    { requireSync: true },
  );

  private readonly policiesResource = rxResource({
    params: () => this.account().id,
    stream: ({ params: accountId }) => this.policiesApi.listPolicies(accountId),
  });

  /** The account's policies, unfiltered; empty until they load. */
  readonly policies: Signal<readonly Policy[]> = computed(() =>
    this.policiesResource.hasValue() ? this.policiesResource.value() : [],
  );

  /** Whether the policies are loading. */
  readonly policiesLoading: Signal<boolean> = this.policiesResource.isLoading;

  /** Whether the policies failed to load. */
  readonly policiesFailed: Signal<boolean> = computed(
    () => this.policiesResource.status() === 'error',
  );

  /** Loads the policies again. */
  reloadPolicies(): void {
    this.policiesResource.reload();
  }
}
