import { HttpContext, HttpErrorResponse } from '@angular/common/http';
import { inject, type EnvironmentProviders } from '@angular/core';
import { catchError, of, throwError } from 'rxjs';

import { AccountsService, type Account } from '@api/index';
import { SKIP_ERROR_TOAST } from '@core/http/error-toast/error-toast.tokens';
import { MyAccountsStore } from '@features/dashboard/my-accounts/state/my-accounts.store';
import { provideRoutedDialog } from '@shared/components/routed-dialog/routed-dialog.providers';
import { ToastService } from '@shared/components/toast/toast.service';

import type { AccountDialogData } from './models/account-dialog.model';
import { AccountDialog } from './account-dialog.component';
import {
  ACCOUNT_DIALOG_DATA_KEY,
  ACCOUNT_DIALOG_TITLE_ID,
  ACCOUNT_LOAD_ERROR_KEYS,
  DASHBOARD_URL,
  HTTP_NOT_FOUND,
  HTTP_NO_ANSWER,
} from './account-dialog.constants';

/** The toast of an account that can't be loaded, as the Account page's resolver words it. */
function loadErrorKeyOf(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === HTTP_NOT_FOUND) return ACCOUNT_LOAD_ERROR_KEYS.notFound;
    if (error.status === HTTP_NO_ANSWER) return ACCOUNT_LOAD_ERROR_KEYS.network;
  }
  return ACCOUNT_LOAD_ERROR_KEYS.server;
}

/**
 * Opens the account form in a routed dialog while the router is at `accounts/new` or
 * `accounts/:id/edit` of `/dashboard` (AC-MANAGE-02, AD-21), and goes back to `/dashboard` with
 * My accounts' query params on Cancel, Escape and the backdrop. The role guard of the routes has
 * already kept a viewer out (AC-MANAGE-03). The edit route loads the account itself, since the
 * route can be opened by URL, and handles a failure as the account resolver does: a toast, and
 * back to `/dashboard` (AC-MANAGE-04, DEC-43). Provided by the Dashboard routes.
 */
export function provideAccountDialog(): EnvironmentProviders {
  return provideRoutedDialog<Account, AccountDialogData>({
    dataKey: ACCOUNT_DIALOG_DATA_KEY,
    component: AccountDialog,
    titleId: ACCOUNT_DIALOG_TITLE_ID,
    loadRecord: (target) => {
      const id = target.params['id'];
      if (id === undefined) return of(null);
      const toasts = inject(ToastService);
      return inject(AccountsService)
        .getAccount(Number(id), 'body', { context: new HttpContext().set(SKIP_ERROR_TOAST, true) })
        .pipe(
          catchError((error: unknown) => {
            toasts.show(loadErrorKeyOf(error), 'error');
            return throwError(() => error);
          }),
        );
    },
    backUrl: () => DASHBOARD_URL,
    keepQueryParams: true,
    dialogData: ({ record, cancel, whileSaving }) => {
      // Read when a dialog opens, so that a visit to the Dashboard doesn't build it twice.
      const store = inject(MyAccountsStore);
      return {
        account: record,
        cancel,
        save: (value) => whileSaving(() => store.saveAccount(value, record)),
      };
    },
  });
}
