import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

/**
 * The tooltip an offline-disabled control shows (AC-PWA-11): an element with `role="tooltip"`
 * that the control's `aria-describedby` points at.
 */
@Component({
  selector: 'app-offline-tooltip',
  imports: [TranslatePipe],
  template: '{{ "common.offline.tooltip" | translate }}',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'tooltip',
    '[id]': 'tooltipId()',
    class:
      'pointer-events-none block max-w-72 rounded-toolbar border border-border bg-surface-raised px-3 py-2 text-sm text-text shadow-lg',
  },
})
export class OfflineTooltipComponent {
  /** The `id` the control's `aria-describedby` names. */
  readonly tooltipId = input.required<string>();
}
