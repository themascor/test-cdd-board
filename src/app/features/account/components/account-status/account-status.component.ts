import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The Account page's Account Status stepper: Submitted to Renew, up to the account's `stage`. */
@Component({
  selector: 'app-account-status',
  template: '',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountStatus {}
