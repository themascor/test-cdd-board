import { HttpContext, HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, linkedSignal, signal, type Signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  catchError,
  firstValueFrom,
  map,
  of,
  scan,
  startWith,
  switchMap,
  type Observable,
} from 'rxjs';

import { PoliciesService, type Policy } from '@api/index';
import { SKIP_ERROR_TOAST } from '@core/http/error-toast/error-toast.tokens';
import { RESOURCE_VERSION } from '@core/http/if-match/if-match.tokens';
import { ToastService } from '@shared/components/toast/toast.service';

import { AccountStore } from '../../state/account.store';
import type { PolicyFormValue } from '../components/policy-form/models/policy-form.model';
import type { PolicySaveOutcome } from '../models/policy-save.model';
import { INITIAL_STATE, type PageState, type Progress } from '../models/policies-page.model';
import {
  HTTP_CONFLICT,
  HTTP_NO_ANSWER,
  HTTP_PRECONDITION_FAILED,
} from '../policies-table.constants';
import { toastKeyOf } from '../policies-table.utils';
import {
  EMPTY_POLICIES_QUERY,
  type PoliciesQuery,
  type PolicyGroup,
  type PolicyGrouping,
  type PolicyRow,
  type PolicyStatusFilter,
  type PolicyTotals,
} from '../models/policy-row.model';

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

/** The sum of a money column over the rows. */
function sum(rows: readonly PolicyRow[], field: (row: PolicyRow) => number): number {
  return rows.reduce((total, row) => total + field(row), 0);
}

/** The TOTAL row's values (DEC-13). */
function totalsOf(rows: readonly PolicyRow[]): PolicyTotals {
  const premium = sum(rows, (row) => row.premium);
  const withExpiring = rows.filter((row) => row.expiringPremium > 0);
  const expiringOfThose = sum(withExpiring, (row) => row.expiringPremium);
  const withLossRatio = rows.filter((row) => row.lossRatio !== null);
  const premiumOfThose = sum(withLossRatio, (row) => row.premium);
  return {
    count: rows.length,
    expiringTech: sum(rows, (row) => row.expiringTech),
    expiringPremium: sum(rows, (row) => row.expiringPremium),
    renewalToTech: sum(rows, (row) => row.renewalToTech),
    renewalTech: sum(rows, (row) => row.renewalTech),
    premium,
    rateChange:
      withExpiring.length > 0
        ? ((sum(withExpiring, (row) => row.premium) - expiringOfThose) / expiringOfThose) * 100
        : null,
    lossRatio:
      premiumOfThose > 0
        ? sum(withLossRatio, (row) => (row.lossRatio ?? 0) * row.premium) / premiumOfThose
        : null,
  };
}

/** The rows under group headers, in the order each group first appears. */
function groupRows(rows: readonly PolicyRow[], grouping: PolicyGrouping): readonly PolicyGroup[] {
  if (grouping === 'none') {
    return [{ id: 'none', label: null, rows }];
  }
  const groups = new Map<string, PolicyRow[]>();
  for (const row of rows) {
    const label = grouping === 'status' ? row.status : row.line;
    groups.set(label, [...(groups.get(label) ?? []), row]);
  }
  return [...groups].map(([label, members]) => ({ id: label, label, rows: members }));
}

/**
 * The state of the Account page's Policies table (AD-20): the account's policies for the
 * toolbar's search and status, their rows and the TOTAL row. Search and status go to the Mock API
 * as query params through one `switchMap` pipeline, so a new query cancels the request in flight
 * (AC-DATA-10); the rate changes and totals are `computed()` signals over the rows, so a change to
 * a row flows into them (AC-STATE-02). Provided by the Account routes, so the table and the policy
 * dialog share it: a save through the dialog shows in the table (AD-20).
 */
@Injectable()
export class PoliciesTableStore {
  private readonly api = inject(PoliciesService);
  private readonly toasts = inject(ToastService);
  private readonly account = inject(AccountStore).account;

  private readonly queryState = signal<PoliciesQuery>(EMPTY_POLICIES_QUERY);
  private readonly groupingState = signal<PolicyGrouping>('none');
  /** Counts the retries, so that the same query can be asked again after a failure. */
  private readonly attempt = signal(0);
  /** Ids of policies that are shown before the server has answered; they count down from -1. */
  private nextPendingId = -1;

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

  /** What the rows are grouped by; client-side, over the rows shown (DEC-18). */
  readonly grouping: Signal<PolicyGrouping> = this.groupingState.asReadonly();

  /** The policies as table rows, in the Mock API's order. */
  readonly rows: Signal<readonly PolicyRow[]> = computed(() => this.current().map(toRow));

  /** The rows under their group headers; one unlabelled group while not grouped (AC-ACCT-22). */
  readonly groups: Signal<readonly PolicyGroup[]> = computed(() =>
    groupRows(this.rows(), this.groupingState()),
  );

  /** The TOTAL row, over every row shown whatever the grouping (AC-ACCT-21). */
  readonly totals: Signal<PolicyTotals> = computed(() => totalsOf(this.rows()));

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

  /** Groups the rows by status or line, or not at all. */
  setGrouping(grouping: PolicyGrouping): void {
    this.groupingState.set(grouping);
  }

  /** Fetches the policies again, after a failure. */
  reload(): void {
    this.attempt.update((n) => n + 1);
  }

  /**
   * Saves a policy (AC-POL-07, AC-POL-08): a new one when `editing` is `null`, else the changes to
   * `editing`. The rows show the change at once, so the totals follow; the answer replaces it,
   * or, when the request fails, the rows go back to what they were.
   */
  async save(value: PolicyFormValue, editing: Policy | null): Promise<PolicySaveOutcome> {
    const fields = { ...value, accountId: this.account().id };
    const shownId = editing?.id ?? this.nextPendingId--;
    const shown: Policy = { ...fields, id: shownId, version: editing?.version ?? 0 };
    this.current.update((policies) =>
      editing
        ? policies.map((policy) => (policy.id === shownId ? shown : policy))
        : [...policies, shown],
    );
    const context = new HttpContext().set(SKIP_ERROR_TOAST, true);
    const request = editing
      ? this.api.updatePolicy(editing.id, fields, 'body', {
          context: context.set(RESOURCE_VERSION, editing.version),
        })
      : this.api.createPolicy(fields, 'body', { context });
    try {
      const saved = await firstValueFrom(request);
      this.current.update((policies) =>
        policies.map((policy) => (policy.id === shownId ? saved : policy)),
      );
      return 'saved';
    } catch (error) {
      // Back to what the table showed: the new policy goes, an edited one is as it was.
      this.current.update((policies) =>
        editing
          ? policies.map((policy) => (policy.id === shownId ? editing : policy))
          : policies.filter((policy) => policy.id !== shownId),
      );
      return this.outcomeOf(error);
    }
  }

  /** What a failed save was, and the toast that says so (a taken number is shown on the form). */
  private outcomeOf(error: unknown): PolicySaveOutcome {
    const status = error instanceof HttpErrorResponse ? error.status : HTTP_NO_ANSWER;
    if (status === HTTP_CONFLICT) return 'numberTaken';
    this.toasts.show(toastKeyOf(status), 'error');
    return status === HTTP_PRECONDITION_FAILED ? 'changedElsewhere' : 'failed';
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
