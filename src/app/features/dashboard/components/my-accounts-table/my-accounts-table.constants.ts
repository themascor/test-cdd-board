import type { StatusDotColor } from '../../../../shared/components/status-dot/models/status-dot.model';
import type { MyAccountsColumn } from '../../models/my-accounts.model';

/** The money columns end where the design's figures end, 20 px before the next column. */
const RIGHT_ALIGNED = 'text-right pr-5';

/**
 * The columns, in the design's order. Each width is the column's share of the 1599 px the design
 * gives the table, written out in full so Tailwind finds the classes.
 */
export const COLUMNS: readonly MyAccountsColumn[] = [
  {
    id: 'name',
    labelKey: 'dashboard.myAccounts.columns.name',
    widthClass: 'w-[18.89%]',
  },
  { id: 'line', labelKey: 'dashboard.myAccounts.columns.line', widthClass: 'w-[11.44%]' },
  { id: 'broker', labelKey: 'dashboard.myAccounts.columns.broker', widthClass: 'w-[11.44%]' },
  {
    id: 'renewalDate',
    labelKey: 'dashboard.myAccounts.columns.renewalDate',
    widthClass: 'w-[6.75%]',
  },
  {
    id: 'premium',
    labelKey: 'dashboard.myAccounts.columns.premium',
    widthClass: 'w-[4.69%]',
    alignClass: RIGHT_ALIGNED,
  },
  {
    id: 'ratedPremium',
    labelKey: 'dashboard.myAccounts.columns.ratedPremium',
    widthClass: 'w-[7.25%]',
    alignClass: RIGHT_ALIGNED,
  },
  {
    id: 'lossRatio',
    labelKey: 'dashboard.myAccounts.columns.lossRatio',
    widthClass: 'w-[5.82%]',
  },
  { id: 'appetite', labelKey: 'dashboard.myAccounts.columns.appetite', widthClass: 'w-[6.38%]' },
  { id: 'status', labelKey: 'dashboard.myAccounts.columns.status', widthClass: 'w-[7.82%]' },
  { id: 'triage', labelKey: 'dashboard.myAccounts.columns.triage', widthClass: 'w-[5.19%]' },
  {
    id: 'winnability',
    labelKey: 'dashboard.myAccounts.columns.winnability',
    widthClass: 'w-[11.51%]',
  },
];

/** The width of the actions column, which has no visible header (the design's last 45 px). */
export const ACTIONS_WIDTH_CLASS = 'w-[2.81%]';

/** The status dot's colour role per status (AC-DASH-11). */
export const STATUS_COLORS: Readonly<Record<string, StatusDotColor | undefined>> = {
  Active: 'success',
  'Under review': 'primary-strong',
};
