import { Injectable, type Signal } from '@angular/core';

import type { WorkQueueItem } from '../../../api/generated';

/** The Work Queue's tabs, in the order they show: the values of query param `wq` (AC-DASH-02). */
export const WORK_QUEUE_TAB_IDS = ['assigned', 'pending', 'referrals'] as const;

/** One of the Work Queue's tabs. */
export type WorkQueueTabId = (typeof WORK_QUEUE_TAB_IDS)[number];

/** The tab shown when query param `wq` is missing or unknown. */
export const DEFAULT_WORK_QUEUE_TAB: WorkQueueTabId = 'assigned';

/**
 * The Work Queue card's state (AD-06): the selected tab, kept in query param `wq`, over the
 * cached work queue, giving each tab's count and the rows the selected tab shows (DEC-14).
 */
@Injectable()
export class WorkQueueStore {
  /** The selected tab. */
  readonly tab: Signal<WorkQueueTabId> = (() => {
    throw new Error('not implemented');
  })();

  /** The number of items each tab holds. */
  readonly counts: Signal<Readonly<Record<WorkQueueTabId, number>>> = (() => {
    throw new Error('not implemented');
  })();

  /** The items of the selected tab. */
  readonly rows: Signal<readonly WorkQueueItem[]> = (() => {
    throw new Error('not implemented');
  })();

  /** Selects a tab, which writes it to query param `wq`. */
  select(_tab: WorkQueueTabId): void {
    throw new Error('not implemented');
  }
}
