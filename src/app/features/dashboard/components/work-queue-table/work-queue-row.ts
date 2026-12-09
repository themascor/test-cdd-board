import type { WorkQueueItem } from '../../../../api/generated';
import type { WorkQueueRow } from '../../models/work-queue.model';
import { STATUS_COLORS } from './work-queue-table.constants';

/** The initials of a name: the first letters of its first two words, or of a single word. */
export function initialsOf(name: string): string {
  const words = name.split(/\s+/).filter((word) => word.length > 0);
  const [first = '', second] = words;
  const letters = second ? `${first.charAt(0)}${second.charAt(0)}` : first.slice(0, 2);
  return letters.toUpperCase();
}

/** Prepares a work queue item for display as a table row. */
export function toRow(item: WorkQueueItem): WorkQueueRow {
  return {
    id: item.id,
    accountId: item.accountId,
    initials: initialsOf(item.originator),
    originator: item.originator,
    client: item.account,
    line: item.line,
    type: item.type,
    status: item.status,
    statusColor: STATUS_COLORS[item.status] ?? 'primary',
    created: item.created,
  };
}
