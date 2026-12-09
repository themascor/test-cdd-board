import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import type { Account } from '../../../../api/generated';
import { PaddedDate } from '../../../../shared/pipes/padded-date/padded-date';
import { toRow } from './my-accounts-row';
import { ACTIONS_WIDTH_CLASS, COLUMNS } from './my-accounts-table.constants';

/**
 * The Dashboard's My accounts table: its accounts as input, one row each (AC-DASH-10), under
 * `th scope="col"` headers (AC-A11Y-09). Where the card is narrower than the table, the whole
 * table scrolls sideways inside the card (AC-UI-05).
 */
@Component({
  selector: 'app-my-accounts-table',
  imports: [PaddedDate, TranslatePipe],
  templateUrl: './my-accounts-table.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyAccountsTable {
  /** The accounts to show, in order. */
  readonly rows = input.required<readonly Account[]>();

  protected readonly viewRows = computed(() => this.rows().map(toRow));

  protected readonly columns = COLUMNS;
  protected readonly actionsWidthClass = ACTIONS_WIDTH_CLASS;
}
