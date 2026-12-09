import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The Dashboard's My accounts card: the first page of accounts in a table (AC-DASH-10). */
@Component({
  selector: 'app-my-accounts',
  templateUrl: './my-accounts.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyAccounts {}
