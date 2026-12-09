import type { WorkQueueTabId } from '../../state/work-queue.store';

/** One tab of the Work Queue card. */
export interface WorkQueueTab {
  readonly id: WorkQueueTabId;
  /** The translation key of the tab's label, which takes the tab's `count`. */
  readonly labelKey: string;
}

/** The Work Queue's tabs, in the design's order (AC-DASH-01). */
export const WORK_QUEUE_TABS: readonly WorkQueueTab[] = [
  { id: 'assigned', labelKey: 'dashboard.workQueue.tabs.assigned' },
  { id: 'pending', labelKey: 'dashboard.workQueue.tabs.pending' },
  { id: 'referrals', labelKey: 'dashboard.workQueue.tabs.referrals' },
];

/** The id of the tabpanel the tabs control. */
export const PANEL_ID = 'work-queue-panel';

/** The id of a tab's button. */
export function tabElementId(id: WorkQueueTabId): string {
  return `work-queue-tab-${id}`;
}
