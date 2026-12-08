import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { StatusDotColor } from './models/status-dot.model';

/** Utility classes per colour role, written out in full so Tailwind finds them. */
const COLOR_CLASSES: Record<StatusDotColor, string> = {
  primary: 'bg-primary',
  'primary-strong': 'bg-primary-strong',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
};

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
