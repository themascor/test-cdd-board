import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { Account } from '../../../../api/generated';

/** The Account page's breadcrumb and header: logo, name, address, account number, broker and underwriter. */
@Component({
  selector: 'app-account-header',
  template: '',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountHeader {
  /** The account the page shows. */
  readonly account = input.required<Account>();
}
