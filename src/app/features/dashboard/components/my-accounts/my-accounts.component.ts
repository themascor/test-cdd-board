import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { DataStateComponent } from '../../../../core/components/data-state/data-state.component';
import { MyAccountsStore } from '../../state/my-accounts.store';
import { MyAccountsTable } from '../my-accounts-table/my-accounts-table.component';
import { CARD_HEIGHT_PX } from './my-accounts.constants';

/** The Dashboard's My accounts card: the first page of accounts in a table (AC-DASH-10). */
@Component({
  selector: 'app-my-accounts',
  imports: [DataStateComponent, MyAccountsTable, TranslatePipe],
  providers: [MyAccountsStore],
  templateUrl: './my-accounts.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyAccounts {
  protected readonly store = inject(MyAccountsStore);
  protected readonly cardHeight = CARD_HEIGHT_PX;
}
