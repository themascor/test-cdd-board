import { ChangeDetectionStrategy, Component } from '@angular/core';

import { AccountStore } from '../../state/account.store';

/** The Account page's frame: the header and one slot per section (AD-05). */
@Component({
  selector: 'app-account-page',
  template: '',
  providers: [AccountStore],
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountPage {}
