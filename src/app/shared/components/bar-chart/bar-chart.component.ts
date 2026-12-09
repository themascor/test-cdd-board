import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { ChartTable } from '../chart-table/chart-table.component';
import {
  BAR_HEIGHT,
  FACTOR_BAR_WIDTH,
  TONE_CLASSES,
  TRACK_PATH,
  TRACK_WIDTH,
} from './bar-chart.constants';
import { buildBarViews } from './bar-chart.utils';
import type { BarChartTone, BarChartVariant, BarDatum } from './models/bar-chart.model';

/**
 * A horizontal bar chart drawn in SVG from the bars it is given (AC-CHART-01): each bar is its
 * value's share of `max`, with its label and value beside it. It renders `<app-chart-table>`, the
 * text alternative that lists its values (AC-CHART-02).
 */
@Component({
  selector: 'app-bar-chart',
  imports: [ChartTable],
  templateUrl: './bar-chart.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BarChart {
  /** Gives each chart's gradients ids no other chart on the page shares. */
  private static nextChartId = 1;

  /** The bars, top to bottom. */
  readonly bars = input.required<readonly BarDatum[]>();
  /** The value a full bar stands for. */
  readonly max = input(100);
  /** `position`: label and value beside a track; `factor`: a numbered row, the label above its bar. */
  readonly variant = input<BarChartVariant>('position');
  /** The bars' colour. */
  readonly tone = input<BarChartTone>('primary');
  /** The text alternative's name, already translated: what the chart shows. */
  readonly caption = input.required<string>();
  /** The text alternative's first column header, already translated. */
  readonly labelHeader = input.required<string>();
  /** The text alternative's second column header, already translated. */
  readonly valueHeader = input.required<string>();

  protected readonly chartId = BarChart.nextChartId++;
  protected readonly trackWidth = TRACK_WIDTH;
  protected readonly barHeight = BAR_HEIGHT;
  protected readonly trackPath = TRACK_PATH;

  protected readonly views = computed(() =>
    buildBarViews(
      this.bars(),
      this.max(),
      this.variant() === 'factor' ? FACTOR_BAR_WIDTH : TRACK_WIDTH,
    ),
  );

  protected readonly toneClasses = computed(() => TONE_CLASSES[this.tone()]);

  protected readonly rows = computed(() =>
    this.bars().map(({ id, label, valueText }) => ({ id, label, valueText })),
  );
}
