import type { WorkQueueTab, WorkQueueTabId } from './models/work-queue.model';

/** The Work Queue's tabs, in the order they show: the values of query param `wq`. */
export const WORK_QUEUE_TAB_IDS: readonly WorkQueueTabId[] = ['assigned', 'pending', 'referrals'];

/** The tab shown when query param `wq` is missing or unknown. */
export const DEFAULT_WORK_QUEUE_TAB: WorkQueueTabId = 'assigned';

/** The Work Queue's tabs, in the design's order. */
export const WORK_QUEUE_TABS: readonly WorkQueueTab[] = WORK_QUEUE_TAB_IDS.map((id) => ({
  id,
  labelKey: `dashboard.workQueue.tabs.${id}`,
}));

/** The id of the tabpanel the tabs control. */
export const PANEL_ID = 'work-queue-panel';

/** The card's final height in pixels (D-DASH.work-queue), so loading doesn't shift the page. */
export const CARD_HEIGHT_PX = 551;
