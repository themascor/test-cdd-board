import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { SkeletonItem, SkeletonShape } from '../../models/data-state.model';

/**
 * The placeholder a data block shows while its data loads (AD-42): a card of the block's final
 * height holding rounded blocks that sketch the block's layout, a heading bar and then as many
 * rows or lines as fit.
 */
@Component({
  selector: 'app-skeleton',
  templateUrl: './skeleton.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SkeletonComponent {
  /** What the skeleton sketches under the heading bar. */
  readonly shape = input<SkeletonShape>('lines');
  /** The block's final height in pixels. */
  readonly height = input.required<number>();

  protected readonly items = computed<SkeletonItem[]>(() => []);
}
