import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { StatusDotColor } from './models/status-dot.model';
import { COLOR_CLASSES } from './status-dot.constants';

/** A small round dot in a colour role, placed beside the status text it decorates. */
@Component({
  selector: 'app-status-dot',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './status-dot.component.html',
})
export class StatusDot {
  /** The dot's colour role. */
  readonly color = input.required<StatusDotColor>();

  protected readonly colorClass = computed(() => COLOR_CLASSES[this.color()]);
}
