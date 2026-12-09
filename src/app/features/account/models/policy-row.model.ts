/** The statuses the Policies toolbar filters by (AC-ACCT-22). */
export type PolicyStatusFilter = 'Active' | 'Pending';

/** What the Policies toolbar asks of the list: `q` and `status` go to the Mock API (AC-ACCT-22). */
export interface PoliciesQuery {
  /** The search term; empty for none. */
  readonly q: string;
  /** The status to show; `null` shows every status. */
  readonly status: PolicyStatusFilter | null;
}

/** The query before the person has asked for anything. */
export const EMPTY_POLICIES_QUERY: PoliciesQuery = { q: '', status: null };

/** What the Policies table's rows are grouped by (AC-ACCT-22): none, the status or the line. */
export type PolicyGrouping = 'none' | 'status' | 'line';

/** One Policies row as the table shows it: the policy's fields and its rate change. */
export interface PolicyRow {
  /** The policy's id, which tracks the row. */
  readonly id: number;
  /** The line of business (`lob`). */
  readonly line: string;
  readonly policyNo: string;
  /** The effective date as an ISO date; `null` while pending. */
  readonly effective: string | null;
  /** The expiration date as an ISO date; `null` while pending. */
  readonly expiration: string | null;
  /** The status as the data names it (Active, Pending). */
  readonly status: string;
  readonly expiringTech: number;
  readonly expiringPremium: number;
  readonly renewalToTech: number;
  readonly renewalTech: number;
  /** The renewal premium. */
  readonly premium: number;
  /** The change from the expiring to the renewal premium as a percentage; `null` without an expiring premium (DEC-13). */
  readonly rateChange: number | null;
  /** The loss ratio as a percentage (`32` is 32%); `null` when the policy has none. */
  readonly lossRatio: number | null;
}

/** The TOTAL row: sums of the money columns, the total rate change and the weighted loss ratio (DEC-13). */
export interface PolicyTotals {
  /** The number of policies in the row's "TOTAL (N)". */
  readonly count: number;
  readonly expiringTech: number;
  readonly expiringPremium: number;
  readonly renewalToTech: number;
  readonly renewalTech: number;
  readonly premium: number;
  /** Over the policies with an expiring premium above 0; `null` when there are none. */
  readonly rateChange: number | null;
  /** The premium-weighted mean over the policies that have a loss ratio; `null` when there are none. */
  readonly lossRatio: number | null;
}

/** The rows under one group header; the single group of "None" has no label. */
export interface PolicyGroup {
  /** Tracks the group. */
  readonly key: string;
  /** The group header's text, a status or a line; `null` when the rows are not grouped. */
  readonly label: string | null;
  readonly rows: readonly PolicyRow[];
}
