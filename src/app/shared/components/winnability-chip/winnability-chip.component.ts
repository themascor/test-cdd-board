import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { DOTS } from './winnability-chip.constants';

/** An outlined chip with four decorative dots and the winnability level's name (DEC-15). */
@Component({
  selector: 'app-winnability-chip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './winnability-chip.component.html',
})
export class WinnabilityChip {
  /** The level's name: Very Strong, Strong, Medium or Weak. */
  readonly level = input.required<string>();

  protected readonly dots = DOTS;
}
