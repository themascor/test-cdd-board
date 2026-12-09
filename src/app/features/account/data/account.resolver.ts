import { HttpContext, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { RedirectCommand, Router, type ResolveFn } from '@angular/router';
import { catchError, of } from 'rxjs';

import { AccountsService, type Account } from '../../../api/generated';
import { SKIP_ERROR_TOAST } from '../../../core/http/error-toast/error-toast.tokens';
import { ToastService } from '../../../shared/components/toast/toast.service';

const NOT_FOUND_STATUS = 404;
const NO_RESPONSE_STATUS = 0;

/** Where a missing or unreachable account sends the person. */
const FALLBACK_URL = '/dashboard';

/** The translation keys of the toasts the resolver shows itself (the interceptor's is off, AD-12). */
const TOAST_KEYS = {
  notFound: 'account.page.notFound',
  network: 'errors.network',
  server: 'errors.server',
} as const;

function toastKeyFor(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) return TOAST_KEYS.server;
  if (error.status === NOT_FOUND_STATUS) return TOAST_KEYS.notFound;
  return error.status === NO_RESPONSE_STATUS ? TOAST_KEYS.network : TOAST_KEYS.server;
}

/**
 * Loads the account of `/accounts/:id` before the page activates (AC-ACCT-01). The request opts
 * out of the error toast, so a 404 shows "Account not found" here and every other failure its own
 * message; each sends the person back to `/dashboard`.
 */
export const accountResolver: ResolveFn<Account | RedirectCommand> = (route) => {
  const accounts = inject(AccountsService);
  const router = inject(Router);
  const toasts = inject(ToastService);

  const leave = (messageKey: string): RedirectCommand => {
    toasts.show(messageKey, 'error');
    return new RedirectCommand(router.parseUrl(FALLBACK_URL));
  };

  const id = Number(route.paramMap.get('id'));
  if (!Number.isInteger(id) || id < 1) return leave(TOAST_KEYS.notFound);

  return accounts
    .getAccount(id, 'body', { context: new HttpContext().set(SKIP_ERROR_TOAST, true) })
    .pipe(catchError((error: unknown) => of(leave(toastKeyFor(error)))));
};
