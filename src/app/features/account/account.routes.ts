import { inject, provideEnvironmentInitializer } from '@angular/core';
import { Routes } from '@angular/router';

import { AccountPage } from './components/account-page/account-page.component';
import { POLICY_DIALOG_DATA_KEY } from './components/policy-dialog/policy-dialog.constants';
import { PolicyDialogRouting } from './components/policy-dialog/policy-dialog-routing';
import { accountResolver } from './data/account.resolver';
import { policyRoleGuard } from './data/policy-role.guard';

/**
 * `/accounts/:id`: the resolver loads the account before the page activates (AC-ACCT-01). The
 * child routes `policies/new` and `policies/:policyId/edit` show no component: they open the
 * policy dialog over the page (DEC-10, `PolicyDialogRouting`), for an underwriter only
 * (AC-POL-03).
 */
export const routes: Routes = [
  {
    path: '',
    component: AccountPage,
    resolve: { account: accountResolver },
    providers: [
      PolicyDialogRouting,
      provideEnvironmentInitializer(() => {
        inject(PolicyDialogRouting);
      }),
    ],
    children: [
      {
        path: 'policies/new',
        canActivate: [policyRoleGuard],
        data: { [POLICY_DIALOG_DATA_KEY]: 'new' },
        children: [],
      },
      {
        path: 'policies/:policyId/edit',
        canActivate: [policyRoleGuard],
        data: { [POLICY_DIALOG_DATA_KEY]: 'edit' },
        children: [],
      },
    ],
  },
];
