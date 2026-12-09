import type { Account } from '../../../../../../api/generated';
import type { MyAccountRow } from '../../../../models/my-accounts.model';
import { STATUS_COLORS } from './my-accounts-table.constants';

/** Prepares an account for display as a table row. */
export function toRow(account: Account): MyAccountRow {
  return {
    id: account.id,
    name: account.name,
    segment: account.segment,
    line: account.line,
    broker: account.broker,
    renewalDate: account.renewalDate,
    premium: account.premium,
    ratedPremium: account.ratedPremium,
    lossRatio: account.lossRatio,
    appetite: account.appetite,
    status: account.status,
    statusColor: STATUS_COLORS[account.status] ?? 'primary-strong',
    triage: account.triage,
    winnability: account.winnability,
  };
}
