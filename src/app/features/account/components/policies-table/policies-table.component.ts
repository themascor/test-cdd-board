import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The Account page's Policies section: a toolbar over a table of the account's policies. */
@Component({
  selector: 'app-policies-table',
  template: '',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PoliciesTable {}
