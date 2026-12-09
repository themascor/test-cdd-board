import { WORK_QUEUE_TAB_IDS, type WorkQueueTabId } from '../../state/work-queue.store';

/** One tab of the Work Queue card. */
export interface WorkQueueTab {
  readonly id: WorkQueueTabId;
  /** The translation key of the tab's label, which takes the tab's `count`. */
  readonly labelKey: string;
}

/** The Work Queue's tabs, in the design's order (AC-DASH-01). */
export const WORK_QUEUE_TABS: readonly WorkQueueTab[] = WORK_QUEUE_TAB_IDS.map((id) => ({
  id,
  labelKey: `dashboard.workQueue.tabs.${id}`,
}));

/** The id of the tabpanel the tabs control. */
export const PANEL_ID = 'work-queue-panel';

/** The id of a tab's button. */
export function tabElementId(id: WorkQueueTabId): string {
  return `work-queue-tab-${id}`;
}
