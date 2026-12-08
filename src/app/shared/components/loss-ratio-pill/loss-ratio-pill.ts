import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { Percentage } from '../../pipes/percentage';

/** A loss ratio's colour role (DEC-12). */
export type LossRatioTone = 'success' | 'warning' | 'danger';

/** Below this percentage a loss ratio is `success`; from here to `DANGER_FROM` it is `warning` (DEC-12). */
const WARNING_FROM = 35;
/** From this percentage a loss ratio is `danger` (DEC-12). */
const DANGER_FROM = 60;

/** Utility classes per tone, written out in full so Tailwind finds them. */
const TONE_CLASSES: Record<LossRatioTone, string> = {
  success: 'bg-success text-text-on-primary',
  warning: 'bg-warning text-text-on-success',
  danger: 'bg-danger text-text-on-primary',
};

/** A loss ratio as a pill coloured by DEC-12, or "N/A" when there is none. */
@Component({
  selector: 'app-loss-ratio-pill',
  imports: [Percentage, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = tone();
    @if (t) {
      <span
        class="inline-flex h-6 min-w-13 items-center justify-center rounded-pill px-2 text-xs font-semibold"
        [class]="toneClasses()"
        [attr.data-tone]="t"
        >{{ value() | percentage }}</span
      >
    } @else {
      <span>{{ 'common.notAvailable' | translate }}</span>
    }
  `,
})
export class LossRatioPill {
  /** The loss ratio as a percentage (`32` is 32%), or `null` when the policy has none. */
  readonly value = input.required<number | null>();

  protected readonly tone = computed<LossRatioTone | null>(() => {
    const value = this.value();
    if (value === null) {
      return null;
    }
    if (value >= DANGER_FROM) {
      return 'danger';
    }
    return value >= WARNING_FROM ? 'warning' : 'success';
  });

  protected readonly toneClasses = computed(() => {
    const tone = this.tone();
    return tone ? TONE_CLASSES[tone] : '';
  });
}
