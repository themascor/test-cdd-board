import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** The colour roles a status dot can take: the Spec's colour tokens of the same names. */
export type StatusDotColor = 'primary' | 'primary-strong' | 'success' | 'warning' | 'danger';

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
  template: `<span
    data-dot
    aria-hidden="true"
    class="inline-block size-2.5 shrink-0 rounded-full"
    [class]="colorClass()"
  ></span>`,
})
export class StatusDot {
  /** The dot's colour role. */
  readonly color = input.required<StatusDotColor>();

  protected readonly colorClass = computed(() => COLOR_CLASSES[this.color()]);
}
