import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { WorkQueueItem } from '../../../../api/generated';

/** The Dashboard's Work Queue table: its rows as input, scrolled in a virtual viewport. */
@Component({
  selector: 'app-work-queue-table',
  templateUrl: './work-queue-table.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkQueueTable {
  /** The work queue items to show, in order. */
  readonly rows = input.required<readonly WorkQueueItem[]>();
}
