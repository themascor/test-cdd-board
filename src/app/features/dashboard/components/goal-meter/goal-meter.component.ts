import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import {
  LABEL_MAX_POSITION,
  LABEL_MIN_POSITION,
  SEGMENT_CLASSES,
  TONE_TEXT_CLASSES,
} from './goal-meter.constants';
import { buildMeterView, clamp } from './goal-meter.view';
import { Goal } from './models/goal.model';

/**
 * One Portfolio goals indicator: a labelled bar in HTML and SVG, a `role="meter"` whose accessible
 * name states its values (AC-DASH-06, AC-DASH-07, AC-CHART-01, AC-CHART-02).
 */
@Component({
  selector: 'app-goal-meter',
  imports: [TranslatePipe],
  templateUrl: './goal-meter.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GoalMeter {
  /** The indicator's title, already translated. */
  readonly label = input.required<string>();
  /** The goal to draw. */
  readonly goal = input.required<Goal>();

  protected readonly segmentClasses = SEGMENT_CLASSES;
  protected readonly toneClasses = TONE_TEXT_CLASSES;

  protected readonly view = computed(() => buildMeterView(this.goal()));

  protected readonly nameParams = computed(() => ({
    label: this.label(),
    ...this.view().nameValues,
  }));

  /** Where the value label is centred: at the value, kept clear of the bar's ends. */
  protected readonly labelPosition = computed(() => {
    const view = this.view();
    return clamp(view.valuePosition, LABEL_MIN_POSITION, LABEL_MAX_POSITION);
  });
}
