import { computed, Injectable, signal, type Signal } from '@angular/core';

import type { Policy } from '@api/index';

import type { PolicyFormValue } from '../components/policy-form/models/policy-form.model';
import type { PolicySaveOutcome } from '../models/policy-save.model';
import type {
  PoliciesQuery,
  PolicyGroup,
  PolicyGrouping,
  PolicyRow,
  PolicyStatusFilter,
  PolicyTotals,
} from '../models/policy-row.model';
import { PoliciesTableLoader } from './policies-table-loader';
import { groupRows, toRow, totalsOf } from './policies-table.store.utils';
import { PolicySaves } from './policy-saves';

/**
 * The state of the Account page's Policies table (AD-20): the account's policies for the
 * toolbar's search and status, their rows and the TOTAL row. The rate changes and totals are
 * `computed()` signals over the rows, so a change to a row flows into them (AC-STATE-02). Provided
 * by the Account routes, so the table and the policy dialog share it: a save through the dialog
 * shows in the table (AD-20). The two concerns live in their own files and this store is their one
 * public face: the query and its loading pipeline (`PoliciesTableLoader`) and saving (`PolicySaves`).
 */
@Injectable()
export class PoliciesTableStore {
  private readonly loader = new PoliciesTableLoader();
  private readonly saves = new PolicySaves(this.loader.current);
  private readonly groupingState = signal<PolicyGrouping>('none');

  /** What the person asked of the list. */
  readonly query: Signal<PoliciesQuery> = this.loader.query;

  /** What the rows are grouped by; client-side, over the rows shown (DEC-18). */
  readonly grouping: Signal<PolicyGrouping> = this.groupingState.asReadonly();

  /** The table is waiting for its policies. */
  readonly loading: Signal<boolean> = this.loader.loading;
  /** The first response, a failure included, has arrived. */
  readonly hasLoaded: Signal<boolean> = this.loader.hasLoaded;
  /** The policies failed to load. */
  readonly failed: Signal<boolean> = this.loader.failed;

  /** The policies as table rows, in the Mock API's order. */
  readonly rows: Signal<readonly PolicyRow[]> = computed(() => this.loader.current().map(toRow));

  /** The rows under their group headers; one unlabelled group while not grouped (AC-ACCT-22). */
  readonly groups: Signal<readonly PolicyGroup[]> = computed(() =>
    groupRows(this.rows(), this.groupingState()),
  );

  /** The TOTAL row, over every row shown whatever the grouping (AC-ACCT-21). */
  readonly totals: Signal<PolicyTotals> = computed(() => totalsOf(this.rows()));

  /** Searches the policies for a term. */
  setSearch(term: string): void {
    this.loader.setSearch(term);
  }

  /** Filters by status; `null` shows every status. */
  setStatus(status: PolicyStatusFilter | null): void {
    this.loader.setStatus(status);
  }

  /** Groups the rows by status or line, or not at all. */
  setGrouping(grouping: PolicyGrouping): void {
    this.groupingState.set(grouping);
  }

  /** Fetches the policies again, after a failure. */
  reload(): void {
    this.loader.reload();
  }

  /**
   * Saves a policy (AC-POL-07, AC-POL-08): a new one when `editing` is `null`, else the changes to
   * `editing`. The rows show the change at once, so the totals follow; the answer replaces it,
   * or, when the request fails, the rows go back to what they were.
   */
  save(value: PolicyFormValue, editing: Policy | null): Promise<PolicySaveOutcome> {
    return this.saves.save(value, editing);
  }
}
