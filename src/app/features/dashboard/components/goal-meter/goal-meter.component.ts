import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { Goal } from './models/goal.model';

/**
 * One Portfolio goals indicator: a labelled bar in HTML and SVG, a `role="meter"` whose accessible
 * name states its values (AC-DASH-06, AC-DASH-07, AC-CHART-01, AC-CHART-02).
 */
@Component({
  selector: 'app-goal-meter',
  templateUrl: './goal-meter.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GoalMeter {
  /** The indicator's title, already translated. */
  readonly label = input.required<string>();
  /** The goal to draw. */
  readonly goal = input.required<Goal>();
}
