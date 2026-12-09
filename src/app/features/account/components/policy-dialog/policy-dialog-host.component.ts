import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { AccountPage } from '../account-page/account-page.component';

/**
 * The component of `/accounts/:id`: the Account page, and the outlet in which the child routes
 * `policies/new` and `policies/:policyId/edit` open the policy dialog (DEC-10).
 *
 * The outlet sits here, not in the page's template: AD-05 leaves that template to the page
 * frame, and the Policies table is deferred until it nears the viewport, so an outlet inside it
 * would not open a dialog reached by URL.
 */
@Component({
  selector: 'app-policy-dialog-host',
  imports: [AccountPage, RouterOutlet],
  templateUrl: './policy-dialog-host.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PolicyDialogHost {}
