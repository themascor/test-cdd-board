import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import type { Account } from '@api/index';

import type { AccountFormValue } from './models/account-form.model';

/**
 * The account form (AC-MANAGE-05 to AC-MANAGE-08): a Reactive Form for an optional `account` to
 * edit. `saved` carries the form's value when Save is pressed on a valid form, `cancelled` fires
 * on Cancel. The dialog around it and the save itself come in T-39 and T-40.
 */
@Component({
  selector: 'app-account-form',
  template: '<form></form>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountFormComponent {
  /** The account to edit; `null` for a new one. */
  readonly account = input<Account | null>(null);
  /** Emits the form's value when Save is pressed on a valid form. */
  readonly saved = output<AccountFormValue>();
  /** Emits when Cancel is pressed. */
  readonly cancelled = output();
}
