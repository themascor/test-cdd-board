import type { Policy } from '@api/index';

import { type PageState, type Progress } from '../models/policies-page.model';
import type {
  PolicyGroup,
  PolicyGrouping,
  PolicyRow,
  PolicyTotals,
} from '../models/policy-row.model';

/** A policy as a table row, with its rate change (DEC-13). */
export function toRow(policy: Policy): PolicyRow {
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
    rateChange: rateChangeOf(policy),
    lossRatio: policy.lossRatio,
  };
}

/** The TOTAL row's values (DEC-13). */
export function totalsOf(rows: readonly PolicyRow[]): PolicyTotals {
  return {
    count: rows.length,
    expiringTech: sum(rows, (row) => row.expiringTech),
    expiringPremium: sum(rows, (row) => row.expiringPremium),
    renewalToTech: sum(rows, (row) => row.renewalToTech),
    renewalTech: sum(rows, (row) => row.renewalTech),
    premium: sum(rows, (row) => row.premium),
    rateChange: totalRateChange(rows),
    lossRatio: totalLossRatio(rows),
  };
}

/** The rows under group headers, in the order each group first appears. */
export function groupRows(
  rows: readonly PolicyRow[],
  grouping: PolicyGrouping,
): readonly PolicyGroup[] {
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
 * Where the pipeline stands once `progress` arrives: it keeps the previous query's policies while
 * the next one loads, and a failure empties them.
 */
export function nextPageState(previous: PageState, progress: Progress): PageState {
  return {
    progress: progress.kind,
    loaded: previous.loaded || progress.kind !== 'loading',
    policies: policiesAfter(previous, progress),
  };
}

function policiesAfter(previous: PageState, progress: Progress): readonly Policy[] {
  if (progress.kind === 'loaded') return progress.policies;
  return progress.kind === 'failed' ? [] : previous.policies;
}

/** How far the premium is from the expiring premium, in percent; `null` without an expiring premium. */
function rateChangeOf(policy: Policy): number | null {
  if (policy.expiringPremium <= 0) return null;
  return ((policy.premium - policy.expiringPremium) / policy.expiringPremium) * 100;
}

/** The sum of a money column over the rows. */
function sum(rows: readonly PolicyRow[], field: (row: PolicyRow) => number): number {
  return rows.reduce((total, row) => total + field(row), 0);
}

/** The rate change of the rows that have an expiring premium, or `null` when none does. */
function totalRateChange(rows: readonly PolicyRow[]): number | null {
  const withExpiring = rows.filter((row) => row.expiringPremium > 0);
  if (withExpiring.length === 0) return null;
  const expiringOfThose = sum(withExpiring, (row) => row.expiringPremium);
  return ((sum(withExpiring, (row) => row.premium) - expiringOfThose) / expiringOfThose) * 100;
}

/** The loss ratio of the rows that have one, weighted by premium, or `null` when none has. */
function totalLossRatio(rows: readonly PolicyRow[]): number | null {
  const withLossRatio = rows.filter((row) => row.lossRatio !== null);
  const premiumOfThose = sum(withLossRatio, (row) => row.premium);
  if (premiumOfThose <= 0) return null;
  return sum(withLossRatio, (row) => (row.lossRatio ?? 0) * row.premium) / premiumOfThose;
}
