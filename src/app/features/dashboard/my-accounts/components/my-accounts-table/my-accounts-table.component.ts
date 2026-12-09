import { UpperCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { IconComponent } from '@shared/components/icon/icon.component';
import { LossRatioPill } from '@shared/components/loss-ratio-pill/loss-ratio-pill.component';
import { MenuComponent } from '@shared/components/menu/menu.component';
import type { MenuItem } from '@shared/components/menu/models/menu.model';
import { StatusDot } from '@shared/components/status-dot/status-dot.component';
import { WinnabilityChip } from '@shared/components/winnability-chip/winnability-chip.component';
import { CompactMoney } from '@shared/pipes/compact-money/compact-money';
import { PaddedDate } from '@shared/pipes/padded-date/padded-date';

import type {
  AccountGroup,
  AccountSort,
  MyAccountRow,
  MyAccountRowGroup,
} from '../../models/my-accounts.model';
import {
  ACTIONS_BUTTON_CLASS,
  ACTIONS_WIDTH_CLASS,
  COLUMNS,
  GROUP_LABEL_KEYS,
  UNGROUPED_ID,
  OPEN_ACCOUNT_ID,
  ROW_MENU_ITEMS,
} from './my-accounts-table.constants';
import { toRow } from './my-accounts-table.utils';

/**
 * The Dashboard's My accounts table: its accounts as input, one row each (AC-DASH-10), under
 * `th scope="col"` headers (AC-A11Y-09). Where the card is narrower than the table, the whole
 * table scrolls sideways inside the card (AC-UI-05).
 */
@Component({
  selector: 'app-my-accounts-table',
  imports: [
    CompactMoney,
    IconComponent,
    LossRatioPill,
    MenuComponent,
    PaddedDate,
    RouterLink,
    StatusDot,
    TranslatePipe,
    UpperCasePipe,
    WinnabilityChip,
  ],
  templateUrl: './my-accounts-table.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyAccountsTable {
  private readonly router = inject(Router);

  /**
   * The accounts to show, in order, in groups. A group with a value has a header row with its
   * label and row count above its rows; rows that are not grouped are one group without a value
   * (AC-DASH-15).
   */
  readonly groups = input.required<readonly AccountGroup[]>();
  /** The sort the rows are in, which the sorted column's header announces (AC-DASH-14). */
  readonly sort = input<AccountSort | null>(null);

  /** Emits the row whose "Delete" was chosen; the card confirms it (AC-MANAGE-12). */
  readonly deleteRequested = output<MyAccountRow>();

  protected readonly viewGroups = computed<readonly MyAccountRowGroup[]>(() =>
    this.groups().map((group) => ({
      id: group.value ?? UNGROUPED_ID,
      value: group.value,
      labelKey: (group.value ? GROUP_LABEL_KEYS[group.value] : undefined) ?? null,
      rows: group.accounts.map(toRow),
    })),
  );

  protected readonly columns = COLUMNS;
  /** The columns and the actions column: what a group header row spans. */
  protected readonly columnCount = COLUMNS.length + 1;
  protected readonly actionsWidthClass = ACTIONS_WIDTH_CLASS;
  protected readonly menuItems = ROW_MENU_ITEMS;
  protected readonly actionsButtonClass = ACTIONS_BUTTON_CLASS;

  /** Acts on the menu item chosen for a row: "Open account" opens that account (DEC-20). */
  protected onChosen(item: MenuItem, row: MyAccountRow): void {
    if (item.id === OPEN_ACCOUNT_ID) {
      void this.router.navigate(['/accounts', row.id]);
    }
  }

  /** The `aria-sort` of a column's header: set only on the column the rows are sorted by. */
  protected ariaSort(columnId: string): 'ascending' | 'descending' | null {
    const sort = this.sort();
    if (sort?.field !== columnId) return null;
    return sort.order === 'asc' ? 'ascending' : 'descending';
  }
}
