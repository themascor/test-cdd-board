import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** The four dots every level draws, as designed (DEC-15). */
const DOTS = [{ id: 0 }, { id: 1 }, { id: 2 }, { id: 3 }];

/** An outlined chip with four decorative dots and the winnability level's name (DEC-15). */
@Component({
  selector: 'app-winnability-chip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="inline-flex h-6 items-center gap-2.5 rounded-pill border border-primary px-2.5 text-xs font-semibold text-primary"
    >
      <span class="flex gap-1">
        @for (dot of dots; track dot.id) {
          <span data-dot aria-hidden="true" class="size-2.5 rounded-full bg-primary"></span>
        }
      </span>
      {{ level() }}
    </span>
  `,
})
export class WinnabilityChip {
  /** The level's name: Very Strong, Strong, Medium or Weak. */
  readonly level = input.required<string>();

  protected readonly dots = DOTS;
}
