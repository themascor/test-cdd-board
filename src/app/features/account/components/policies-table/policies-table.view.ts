import type { PolicyGroup } from '../../models/policy-row.model';
import { lineStyle } from '../policy-cards/policy-cards.view';
import { RATE_CHANGE_DANGER_FROM, STATUS_COLORS } from './policies-table.constants';
import type { PolicyGroupView } from './models/policy-group-view.model';

/** The groups of rows with how to draw each row's line, status and rate change. */
export function toGroupViews(groups: readonly PolicyGroup[]): readonly PolicyGroupView[] {
  return groups.map((group) => ({
    id: group.id,
    label: group.label,
    count: group.rows.length,
    rows: group.rows.map((row) => ({
      id: row.id,
      row,
      line: lineStyle(row.line),
      statusColor: STATUS_COLORS[row.status] ?? 'primary-strong',
      rateChangeDanger: row.rateChange !== null && row.rateChange >= RATE_CHANGE_DANGER_FROM,
    })),
  }));
}
