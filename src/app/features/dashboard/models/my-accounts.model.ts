import type { Appetite } from '../../../api/generated';
import type { StatusDotColor } from '../../../shared/components/status-dot/models/status-dot.model';

/** One column of the My accounts table. */
export interface MyAccountsColumn {
  readonly id: string;
  /** The translation key of the column header. */
  readonly labelKey: string;
  /** Tailwind classes for the column's width, as a share of the table. */
  readonly widthClass: string;
  /** Tailwind classes for the alignment of the header and the cells, when not the default. */
  readonly alignClass?: string;
}

/** One My accounts row as the table shows it: the account's fields, prepared for display. */
export interface MyAccountRow {
  /** The account's id, which tracks the row and is the account page's route parameter. */
  readonly id: number;
  readonly name: string;
  /** The account's segment, shown below the name. */
  readonly segment: string;
  readonly line: string;
  readonly broker: string;
  /** The renewal date as an ISO date. */
  readonly renewalDate: string;
  readonly premium: number;
  readonly ratedPremium: number;
  /** The loss ratio as a percentage (`32` is 32%). */
  readonly lossRatio: number;
  readonly appetite: Appetite;
  /** The status as the data names it (Active, Under review). */
  readonly status: string;
  /** The colour role of the status dot. */
  readonly statusColor: StatusDotColor;
  readonly triage: number;
  /** The winnability level's name. */
  readonly winnability: string;
}
