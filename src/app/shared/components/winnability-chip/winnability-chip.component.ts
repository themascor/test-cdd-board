import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * The four decorative dots every level draws, as designed (DEC-15). The `id`s only give `@for` a
 * track key (`local/track-by-id`); this is not data.
 */
const DOTS = [{ id: 0 }, { id: 1 }, { id: 2 }, { id: 3 }];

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
