import type { WorkQueueTabId } from '../models/work-queue.model';
import { DEFAULT_WORK_QUEUE_TAB, WORK_QUEUE_TAB_IDS } from '../work-queue.constants';

/** The tab a query param value names, or the default tab. */
export function tabOf(value: string | null): WorkQueueTabId {
  return WORK_QUEUE_TAB_IDS.find((id) => id === value) ?? DEFAULT_WORK_QUEUE_TAB;
}
