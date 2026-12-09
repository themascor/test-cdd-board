import type { WorkQueueTabId } from './models/work-queue.model';

/** The id of a tab's button. */
export function tabElementId(id: WorkQueueTabId): string {
  return `work-queue-tab-${id}`;
}
