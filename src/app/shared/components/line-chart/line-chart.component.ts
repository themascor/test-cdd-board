import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { ChartTable } from '../chart-table/chart-table.component';
import {
  LABEL_FONT_SIZE,
  LABEL_BASELINE,
  LINE_WIDTH,
  VIEW_HEIGHT,
  VIEW_WIDTH,
} from './line-chart.constants';
import { buildLineChartView } from './line-chart.utils';
import type { LinePoint } from './models/line-chart.model';

/**
 * A line chart drawn in SVG from the points it is given (AC-CHART-01): one point per label, the
 * lowest value at the bottom and the highest at the top. It renders `<app-chart-table>`, the
 * text alternative that lists its values (AC-CHART-02).
 */
@Component({
  selector: 'app-line-chart',
  imports: [ChartTable],
  templateUrl: './line-chart.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LineChart {
  /** The points, oldest first. */
  readonly points = input.required<readonly LinePoint[]>();
  /** The text alternative's name, already translated: what the chart shows. */
  readonly caption = input.required<string>();
  /** The text alternative's first column header, already translated. */
  readonly labelHeader = input.required<string>();
  /** The text alternative's second column header, already translated. */
  readonly valueHeader = input.required<string>();

  protected readonly width = VIEW_WIDTH;
  protected readonly height = VIEW_HEIGHT;
  protected readonly lineWidth = LINE_WIDTH;
  protected readonly labelY = LABEL_BASELINE;
  protected readonly labelSize = LABEL_FONT_SIZE;

  protected readonly view = computed(() => buildLineChartView(this.points()));

  protected readonly rows = computed(() =>
    this.points().map(({ id, label, valueText }) => ({ id, label, valueText })),
  );
}
