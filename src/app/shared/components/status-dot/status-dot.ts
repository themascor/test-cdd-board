import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** The colour roles a status dot can take: the Spec's colour tokens of the same names. */
export type StatusDotColor = 'primary' | 'primary-strong' | 'success' | 'warning' | 'danger';

/** A small round dot in a colour role, placed beside the status text it decorates. */
@Component({
  selector: 'app-status-dot',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ``,
})
export class StatusDot {
  /** The dot's colour role. */
  readonly color = input.required<StatusDotColor>();
}
