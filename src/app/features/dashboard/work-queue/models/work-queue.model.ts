import type { StatusDotColor } from '@shared/components/status-dot/models/status-dot.model';

/** One Work Queue row as the table shows it: the item's fields, prepared for display. */
export interface WorkQueueRow {
  /** The work queue item's id, which tracks the row. */
  readonly id: number;
  /** The account the item is about: the row's "Open account" target. */
  readonly accountId: number;
  /** The originator's initials, shown in the avatar. */
  readonly initials: string;
  readonly originator: string;
  /** The client's name. */
  readonly client: string;
  /** The client's line of business, shown below the name. */
  readonly line: string;
  readonly type: string;
  /** The status as the data names it (New, Pending Review, Completed). */
  readonly status: string;
  /** The colour role of the status dot. */
  readonly statusColor: StatusDotColor;
  /** The created date as an ISO date. */
  readonly created: string;
}

/** One column of the Work Queue table. */
export interface WorkQueueColumn {
  readonly id: string;
  /** The translation key of the column header. */
  readonly labelKey: string;
}

/** One of the Work Queue's tabs: a value of query param `wq` (AC-DASH-02). */
export type WorkQueueTabId = 'assigned' | 'pending' | 'referrals';

/** One tab of the Work Queue card. */
export interface WorkQueueTab {
  readonly id: WorkQueueTabId;
  /** The translation key of the tab's label, which takes the tab's `count`. */
  readonly labelKey: string;
}
