import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { Account } from '../../../../api/generated';

/** The Dashboard's My accounts table: its accounts as input, one row each (AC-DASH-10). */
@Component({
  selector: 'app-my-accounts-table',
  templateUrl: './my-accounts-table.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyAccountsTable {
  /** The accounts to show, in order. */
  readonly rows = input.required<readonly Account[]>();
}
