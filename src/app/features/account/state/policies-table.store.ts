import { computed, inject, Injectable, linkedSignal, signal, type Signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, scan, startWith, switchMap, type Observable } from 'rxjs';

import { PoliciesService, type Policy } from '../../../api/generated';
import {
  EMPTY_POLICIES_QUERY,
  type PoliciesQuery,
  type PolicyGroup,
  type PolicyGrouping,
  type PolicyRow,
  type PolicyStatusFilter,
  type PolicyTotals,
} from '../models/policy-row.model';
import { AccountStore } from './account.store';

/** What a request of the pipeline has reached. */
type Progress =
  | { readonly kind: 'loading' }
  | { readonly kind: 'loaded'; readonly policies: readonly Policy[] }
  | { readonly kind: 'failed' };

/** The pipeline's state: how far the latest request is, and the policies to show meanwhile. */
interface PageState {
  readonly progress: Progress['kind'];
  readonly policies: readonly Policy[];
  /** A request has ended, in success or failure, since the store started. */
  readonly loaded: boolean;
}

const INITIAL_STATE: PageState = { progress: 'loading', policies: [], loaded: false };

/** A policy as a table row, with its rate change (DEC-13). */
function toRow(policy: Policy): PolicyRow {
  return {
    id: policy.id,
    line: policy.lob,
    policyNo: policy.policyNo,
    effective: policy.effective,
    expiration: policy.expiration,
    status: policy.status,
    expiringTech: policy.expiringTech,
    expiringPremium: policy.expiringPremium,
    renewalToTech: policy.renewalToTech,
    renewalTech: policy.renewalTech,
    premium: policy.premium,
    rateChange:
      policy.expiringPremium > 0
        ? ((policy.premium - policy.expiringPremium) / policy.expiringPremium) * 100
        : null,
    lossRatio: policy.lossRatio,
  };
}

/**
 * The state of the Account page's Policies table (AD-06): the account's policies for the
 * toolbar's search and status, their rows and the TOTAL row. Search and status go to the Mock API
 * as query params through one `switchMap` pipeline, so a new query cancels the request in flight
 * (AC-DATA-10); the rate changes and totals are `computed()` signals over the rows, so a change to
 * a row flows into them (AC-STATE-02). Provided by the Policies table.
 */
@Injectable()
export class PoliciesTableStore {
  private readonly api = inject(PoliciesService);
  private readonly account = inject(AccountStore).account;

  private readonly queryState = signal<PoliciesQuery>(EMPTY_POLICIES_QUERY);
  /** Counts the retries, so that the same query can be asked again after a failure. */
  private readonly attempt = signal(0);

  private readonly page = toSignal(
    toObservable(
      computed(() => ({
        accountId: this.account().id,
        query: this.queryState(),
        attempt: this.attempt(),
      })),
    ).pipe(
      switchMap(({ accountId, query }) => this.fetch(accountId, query)),
      // Keeps the previous query's policies while the next one loads; a failure empties them.
      scan(
        (previous: PageState, progress): PageState => ({
          progress: progress.kind,
          loaded: previous.loaded || progress.kind !== 'loading',
          policies:
            progress.kind === 'loaded'
              ? progress.policies
              : progress.kind === 'failed'
                ? []
                : previous.policies,
        }),
        INITIAL_STATE,
      ),
    ),
    { initialValue: INITIAL_STATE },
  );

  // Writable so that a change to a row can be shown before the server answers; a response replaces it.
  private readonly current = linkedSignal<readonly Policy[]>(() => this.page().policies);

  /** What the person asked of the list. */
  readonly query: Signal<PoliciesQuery> = this.queryState.asReadonly();

  readonly grouping: Signal<PolicyGrouping> = computed(() => notImplemented());

  /** The policies as table rows, in the Mock API's order. */
  readonly rows: Signal<readonly PolicyRow[]> = computed(() => this.current().map(toRow));

  readonly groups: Signal<readonly PolicyGroup[]> = computed(() => notImplemented());
  readonly totals: Signal<PolicyTotals> = computed(() => notImplemented());

  /** The table is waiting for its policies. */
  readonly loading: Signal<boolean> = computed(() => this.page().progress === 'loading');
  /** The first response, a failure included, has arrived. */
  readonly hasLoaded: Signal<boolean> = computed(() => this.page().loaded);
  /** The policies failed to load. */
  readonly failed: Signal<boolean> = computed(() => this.page().progress === 'failed');

  /** Searches the policies for a term. */
  setSearch(term: string): void {
    this.queryState.update((query) => (query.q === term ? query : { ...query, q: term }));
  }

  /** Filters by status; `null` shows every status. */
  setStatus(status: PolicyStatusFilter | null): void {
    this.queryState.update((query) => (query.status === status ? query : { ...query, status }));
  }

  setGrouping(_grouping: PolicyGrouping): void {
    notImplemented();
  }

  /** Fetches the policies again, after a failure. */
  reload(): void {
    this.attempt.update((n) => n + 1);
  }

  private fetch(accountId: number, query: PoliciesQuery): Observable<Progress> {
    return this.api
      .listPolicies(accountId, query.q === '' ? undefined : query.q, query.status ?? undefined)
      .pipe(
        map((policies): Progress => ({ kind: 'loaded', policies })),
        catchError(() => of<Progress>({ kind: 'failed' })),
        // The table shows its loading state from the moment the query changes.
        startWith<Progress, [Progress]>({ kind: 'loading' }),
      );
  }
}

function notImplemented(): never {
  throw new Error('not implemented');
}
