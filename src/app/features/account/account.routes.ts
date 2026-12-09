import { inject, provideEnvironmentInitializer } from '@angular/core';
import { Routes } from '@angular/router';

import { accountResolver } from '@features/account/data/account.resolver';
import { policyRoleGuard } from '@features/account/data/policy-role.guard';
import { AccountPage } from '@features/account/page/account-page.component';
import { PolicyDialogRouting } from '@features/account/policies-table/components/policy-dialog/policy-dialog-routing';
import { POLICY_DIALOG_DATA_KEY } from '@features/account/policies-table/components/policy-dialog/policy-dialog.constants';
import { ACCOUNT_DATA_KEY } from '@features/account/state/account.constants';
import { AccountStore } from '@features/account/state/account.store';

/**
 * `/accounts/:id`: the resolver loads the account before the page activates (AC-ACCT-01). The
 * child routes `policies/new` and `policies/:policyId/edit` show no component: they open the
 * policy dialog over the page (DEC-10, `PolicyDialogRouting`), for an underwriter only
 * (AC-POL-03). The account store is provided here, so every section of the page reads the same
 * instance (AD-20).
 */
export const routes: Routes = [
  {
    path: '',
    component: AccountPage,
    resolve: { [ACCOUNT_DATA_KEY]: accountResolver },
    providers: [
      AccountStore,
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
