import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { ChartTableRow } from './models/chart-table.model';

/**
 * A chart's text alternative: a table of its values that only assistive technology reads
 * (AC-CHART-02). The caption is the table's accessible name.
 */
@Component({
  selector: 'app-chart-table',
  templateUrl: './chart-table.component.html',
  host: { class: 'sr-only' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChartTable {
  /** The table's name, already translated: what the chart shows. */
  readonly caption = input.required<string>();
  /** The first column's header, already translated. */
  readonly labelHeader = input.required<string>();
  /** The second column's header, already translated. */
  readonly valueHeader = input.required<string>();
  /** The chart's values, in the order the chart shows them. */
  readonly rows = input.required<readonly ChartTableRow[]>();
}
