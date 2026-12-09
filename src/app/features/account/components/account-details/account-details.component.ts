import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Account Details: the heading, the side navigation as a vertical `tablist` (AC-ACCT-11,
 * AC-A11Y-07) and the one panel, Winnability, which fills it. Provides the winnability store the
 * panel's sections read (AD-06).
 */
@Component({
  selector: 'app-account-details',
  template: '',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountDetails {}
