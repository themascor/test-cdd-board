import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

/**
 * The loading, error and empty states every data block shares (AC-DATA-11). While `loading`,
 * a skeleton of the block's final height shows; on `error`, a message with a Retry button;
 * when `empty`, the content marked `empty-state`; otherwise the block's own content.
 */
@Component({
  selector: 'app-data-state',
  imports: [TranslatePipe],
  templateUrl: './data-state.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataStateComponent {
  /** The block is waiting for its data. */
  readonly loading = input(false);
  /** The block's data failed to load. */
  readonly error = input(false);
  /** The data loaded and there is nothing to show. */
  readonly empty = input(false);
  /** The block's final height in pixels, so the skeleton doesn't shift the page. */
  readonly skeletonHeight = input.required<number>();
  /** Emits when the person presses Retry. */
  readonly retry = output();
}
