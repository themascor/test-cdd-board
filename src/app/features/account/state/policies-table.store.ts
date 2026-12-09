import { computed, Injectable, type Signal } from '@angular/core';

import type {
  PoliciesQuery,
  PolicyGroup,
  PolicyGrouping,
  PolicyRow,
  PolicyStatusFilter,
  PolicyTotals,
} from '../models/policy-row.model';

/**
 * The state of the Account page's Policies table (AD-06): the account's policies for the
 * toolbar's search and status, their rows and the TOTAL row. Provided by the Policies table.
 */
@Injectable()
export class PoliciesTableStore {
  readonly query: Signal<PoliciesQuery> = computed(() => notImplemented());
  readonly grouping: Signal<PolicyGrouping> = computed(() => notImplemented());
  readonly rows: Signal<readonly PolicyRow[]> = computed(() => notImplemented());
  readonly groups: Signal<readonly PolicyGroup[]> = computed(() => notImplemented());
  readonly totals: Signal<PolicyTotals> = computed(() => notImplemented());
  readonly loading: Signal<boolean> = computed(() => notImplemented());
  readonly hasLoaded: Signal<boolean> = computed(() => notImplemented());
  readonly failed: Signal<boolean> = computed(() => notImplemented());

  setSearch(_term: string): void {
    notImplemented();
  }

  setStatus(_status: PolicyStatusFilter | null): void {
    notImplemented();
  }

  setGrouping(_grouping: PolicyGrouping): void {
    notImplemented();
  }

  reload(): void {
    notImplemented();
  }
}

function notImplemented(): never {
  throw new Error('not implemented');
}
