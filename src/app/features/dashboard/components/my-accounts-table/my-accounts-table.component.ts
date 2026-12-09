import { UpperCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import type { Account } from '../../../../api/generated';
import { LossRatioPill } from '../../../../shared/components/loss-ratio-pill/loss-ratio-pill.component';
import { StatusDot } from '../../../../shared/components/status-dot/status-dot.component';
import { WinnabilityChip } from '../../../../shared/components/winnability-chip/winnability-chip.component';
import { CompactMoney } from '../../../../shared/pipes/compact-money/compact-money';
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
  imports: [
    CompactMoney,
    LossRatioPill,
    PaddedDate,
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
  /** The accounts to show, in order. */
  readonly rows = input.required<readonly Account[]>();

  protected readonly viewRows = computed(() => this.rows().map(toRow));

  protected readonly columns = COLUMNS;
  protected readonly actionsWidthClass = ACTIONS_WIDTH_CLASS;
}
