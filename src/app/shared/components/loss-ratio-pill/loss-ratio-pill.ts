import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** A loss ratio's colour role (DEC-12). */
export type LossRatioTone = 'success' | 'warning' | 'danger';

/** A loss ratio as a pill coloured by DEC-12, or "N/A" when there is none. */
@Component({
  selector: 'app-loss-ratio-pill',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ``,
})
export class LossRatioPill {
  /** The loss ratio as a percentage (`32` is 32%), or `null` when the policy has none. */
  readonly value = input.required<number | null>();
}
