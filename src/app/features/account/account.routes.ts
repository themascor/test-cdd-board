import { Routes } from '@angular/router';

import { PolicyDialog } from './components/policy-dialog/policy-dialog.component';
import { PolicyDialogHost } from './components/policy-dialog/policy-dialog-host.component';
import { accountResolver } from './data/account.resolver';
import { policyRoleGuard } from './data/policy-role.guard';

/**
 * `/accounts/:id`: the resolver loads the account before the page activates (AC-ACCT-01). The
 * child routes open the policy dialog over the page, for an underwriter only (DEC-10, AC-POL-03).
 */
export const routes: Routes = [
  {
    path: '',
    component: PolicyDialogHost,
    resolve: { account: accountResolver },
    children: [
      { path: 'policies/new', component: PolicyDialog, canActivate: [policyRoleGuard] },
      {
        path: 'policies/:policyId/edit',
        component: PolicyDialog,
        canActivate: [policyRoleGuard],
      },
    ],
  },
];
