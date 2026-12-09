import {
  CdkFixedSizeVirtualScroll,
  CdkVirtualForOf,
  CdkVirtualScrollViewport,
} from '@angular/cdk/scrolling';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import type { WorkQueueItem } from '../../../../api/generated';
import { IconComponent } from '../../../../shared/components/icon/icon.component';
import type { MenuItem } from '../../../../shared/components/menu/models/menu.model';
import { MenuComponent } from '../../../../shared/components/menu/menu.component';
import { StatusDot } from '../../../../shared/components/status-dot/status-dot.component';
import { PaddedDate } from '../../../../shared/pipes/padded-date/padded-date';
import type { WorkQueueRow } from '../../models/work-queue.model';
import { toRow } from './work-queue-row';
import {
  ACTIONS_BUTTON_CLASS,
  COLUMNS,
  OPEN_ACCOUNT_ID,
  ROW_HEIGHT_PX,
  ROW_MENU_ITEMS,
} from './work-queue-table.constants';

/**
 * The Dashboard's Work Queue table: its rows as input, under a header row that stays in view, in
 * a virtual viewport with a fixed row height (AC-PERF-02). It fills the height its container
 * gives it, and the rows scroll inside that (AC-DASH-05).
 */
@Component({
  selector: 'app-work-queue-table',
  imports: [
    CdkFixedSizeVirtualScroll,
    CdkVirtualForOf,
    CdkVirtualScrollViewport,
    IconComponent,
    MenuComponent,
    PaddedDate,
    StatusDot,
    TranslatePipe,
  ],
  templateUrl: './work-queue-table.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkQueueTable {
  private readonly router = inject(Router);

  /** The work queue items to show, in order. */
  readonly rows = input.required<readonly WorkQueueItem[]>();

  protected readonly viewRows = computed(() => this.rows().map(toRow));

  protected readonly columns = COLUMNS;
  protected readonly rowHeight = ROW_HEIGHT_PX;
  protected readonly menuItems = ROW_MENU_ITEMS;
  protected readonly actionsButtonClass = ACTIONS_BUTTON_CLASS;

  /** Tracks a row by its item's id (AC-PERF-03). */
  protected readonly trackById = (_index: number, row: WorkQueueRow): number => row.id;

  /** Acts on the menu item chosen for a row: "Open account" opens the account the row is about (DEC-20). */
  protected onChosen(item: MenuItem, row: WorkQueueRow): void {
    if (item.id === OPEN_ACCOUNT_ID) {
      void this.router.navigate(['/accounts', row.accountId]);
    }
  }
}
