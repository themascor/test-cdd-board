import { Routes } from '@angular/router';

import { underwriterGuard } from '@core/auth/underwriter.guard';
import { provideAccountDialog } from '@features/dashboard/my-accounts/components/account-dialog/account-dialog-routing';
import {
  ACCOUNT_DIALOG_DATA_KEY,
  DASHBOARD_URL,
  UNDERWRITERS_ONLY_KEY,
} from '@features/dashboard/my-accounts/components/account-dialog/account-dialog.constants';
import { MyAccountsStore } from '@features/dashboard/my-accounts/state/my-accounts.store';
import { DashboardPage } from '@features/dashboard/page/dashboard-page.component';

/** Lets an underwriter into the account form routes and sends a viewer to `/dashboard` (AC-MANAGE-03). */
const accountRoleGuard = underwriterGuard({
  redirectTo: () => DASHBOARD_URL,
  toastKey: UNDERWRITERS_ONLY_KEY,
});

/**
 * `/dashboard`: the child routes `accounts/new` and `accounts/:id/edit` show no component: they
 * open the account dialog over the page (AC-MANAGE-02, AD-21), for an underwriter only
 * (AC-MANAGE-03). The My accounts store is provided here, so the card reads the same instance
 * that the account dialog saves through (AD-20).
 */
export const DASHBOARD_ROUTES: Routes = [
  {
    path: '',
    component: DashboardPage,
    providers: [MyAccountsStore, provideAccountDialog()],
    children: [
      {
        path: 'accounts/new',
        canActivate: [accountRoleGuard],
        data: { [ACCOUNT_DIALOG_DATA_KEY]: 'new' },
        children: [],
      },
      {
        path: 'accounts/:id/edit',
        canActivate: [accountRoleGuard],
        data: { [ACCOUNT_DIALOG_DATA_KEY]: 'edit' },
        children: [],
      },
    ],
  },
];
