import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** An outlined chip with four decorative dots and the winnability level's name (DEC-15). */
@Component({
  selector: 'app-winnability-chip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ``,
})
export class WinnabilityChip {
  /** The level's name: Very Strong, Strong, Medium or Weak. */
  readonly level = input.required<string>();
}
