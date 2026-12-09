import {
  computed,
  inject,
  linkedSignal,
  signal,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, scan, startWith, switchMap, type Observable } from 'rxjs';

import { PoliciesService, type Policy } from '@api/index';

import { AccountStore } from '../../state/account.store';
import { INITIAL_STATE, type Progress } from '../models/policies-page.model';
import {
  EMPTY_POLICIES_QUERY,
  type PoliciesQuery,
  type PolicyStatusFilter,
} from '../models/policy-row.model';
import { nextPageState } from './policies-table.store.utils';

/**
 * The query and the loading pipeline of the Policies table: the account's policies for the
 * toolbar's search and status. They go to the Mock API as query params through one `switchMap`,
 * so a new query cancels the request in flight.
 *
 * Built by its store in a field initialiser: it calls `inject()`, so it needs that injection context.
 */
export class PoliciesTableLoader {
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
      scan(nextPageState, INITIAL_STATE),
    ),
    { initialValue: INITIAL_STATE },
  );

  /**
   * The policies shown. Writable so that a change to a row can be shown before the server answers;
   * a response replaces it.
   */
  readonly current: WritableSignal<readonly Policy[]> = linkedSignal<readonly Policy[]>(
    () => this.page().policies,
  );

  /** What the person asked of the list. */
  readonly query: Signal<PoliciesQuery> = this.queryState.asReadonly();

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

  /** Fetches the policies again, after a failure. */
  reload(): void {
    this.attempt.update((count) => count + 1);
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
