import type { StatusDotColor } from '../../../../../shared/components/status-dot/models/status-dot.model';
import type { PolicyRow } from '../../../models/policy-row.model';
import type { LineStyle } from '../../policy-cards/models/policy-card.model';

/** A row with how the table draws it. */
export interface PolicyRowView {
  /** The policy's id, which tracks the row. */
  readonly id: number;
  readonly row: PolicyRow;
  /** The icon and colour of the row's line; none for a line the Spec doesn't list. */
  readonly line: LineStyle | undefined;
  readonly statusColor: StatusDotColor;
  /** The rate change is 5% or more, so it is drawn in `color.danger` (AC-ACCT-20). */
  readonly rateChangeDanger: boolean;
}

/** The rows under one group header, as the table draws them. */
export interface PolicyGroupView {
  readonly id: string;
  /** The group header's text; `null` when the rows are not grouped. */
  readonly label: string | null;
  readonly count: number;
  readonly rows: readonly PolicyRowView[];
}
