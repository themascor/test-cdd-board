import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { ReducedMotion } from '@core/motion/reduced-motion';

import {
  SKELETON_HEADING_GAP_PX,
  SKELETON_HEADING_PX,
  SKELETON_HEADING_WIDTH_PERCENT,
  SKELETON_ITEM,
} from '../../data-state.constants';
import type { SkeletonItem, SkeletonShape } from '../../models/data-state.model';
import { skeletonItems } from './skeleton.utils';

/**
 * The placeholder a data block shows while its data loads (AD-42): a card of the block's final
 * height holding rounded blocks that sketch the block's layout, a heading bar and then as many
 * rows or lines as fit.
 */
@Component({
  selector: 'app-skeleton',
  imports: [TranslatePipe],
  templateUrl: './skeleton.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SkeletonComponent {
  protected readonly motion = inject(ReducedMotion);

  /** What the skeleton sketches under the heading bar. */
  readonly shape = input<SkeletonShape>('lines');
  /** The block's final height in pixels. */
  readonly height = input.required<number>();

  protected readonly headingHeight = SKELETON_HEADING_PX;
  protected readonly headingWidth = SKELETON_HEADING_WIDTH_PERCENT;
  protected readonly headingGap = SKELETON_HEADING_GAP_PX;
  protected readonly item = computed(() => SKELETON_ITEM[this.shape()]);
  protected readonly items = computed<SkeletonItem[]>(() =>
    skeletonItems(this.shape(), this.height()),
  );
}
