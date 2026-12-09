import type { WorkQueueStatus } from '../../../../api/generated';
import type { MenuItem } from '../../../../shared/components/menu/models/menu.model';
import type { StatusDotColor } from '../../../../shared/components/status-dot/models/status-dot.model';
import type { WorkQueueColumn } from '../../models/work-queue.model';

/** The height of every row, in px: the virtual scroll's fixed `itemSize` (AC-PERF-02). */
export const ROW_HEIGHT_PX = 60;

/** The status dot's colour role per status (AC-DASH-03). */
export const STATUS_COLORS: Readonly<Record<WorkQueueStatus, StatusDotColor>> = {
  New: 'primary',
  'Pending Review': 'warning',
  Completed: 'success',
};

/** The Work Queue's columns, in the design's order. */
export const COLUMNS: readonly WorkQueueColumn[] = [
  { id: 'originator', labelKey: 'dashboard.workQueue.columns.originator' },
  { id: 'client', labelKey: 'dashboard.workQueue.columns.client' },
  { id: 'type', labelKey: 'dashboard.workQueue.columns.type' },
  { id: 'status', labelKey: 'dashboard.workQueue.columns.status' },
  { id: 'created', labelKey: 'dashboard.workQueue.columns.created' },
];

/** The item id of "Open account" in a row's actions menu (DEC-20). */
export const OPEN_ACCOUNT_ID = 'open-account';

/** A row's actions menu (DEC-20). */
export const ROW_MENU_ITEMS: readonly MenuItem[] = [
  { id: OPEN_ACCOUNT_ID, labelKey: 'dashboard.workQueue.openAccount' },
];

/** The look of a row's actions button: a round outlined icon button, as drawn in the design. */
export const ACTIONS_BUTTON_CLASS =
  'inline-flex cursor-pointer rounded-full text-text transition-opacity hover:opacity-80';
