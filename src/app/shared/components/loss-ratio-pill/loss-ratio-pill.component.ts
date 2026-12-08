import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { Percentage } from '../../pipes/percentage/percentage';
import { DANGER_FROM, TONE_CLASSES, WARNING_FROM } from './loss-ratio-pill.constants';
import { LossRatioTone } from './models/loss-ratio.model';

/** A loss ratio as a pill coloured by DEC-12, or "N/A" when there is none. */
@Component({
  selector: 'app-loss-ratio-pill',
  imports: [Percentage, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './loss-ratio-pill.component.html',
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
