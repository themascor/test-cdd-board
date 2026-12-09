import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';

import { ToastService } from '../../../shared/components/toast/toast.service';
import { isApiUrl } from '../api-url';
import { SERVER_ERROR_STATUS } from '../http.constants';
import { ERROR_TOAST_KEYS } from './error-toast.constants';
import { SKIP_ERROR_TOAST } from './error-toast.tokens';

/** The translation key of the toast for a failed request's status (AC-DATA-05). */
function toastKeyFor(status: number): string {
  if (status === 0) {
    return ERROR_TOAST_KEYS.network;
  }
  if (status === 404) {
    return ERROR_TOAST_KEYS.notFound;
  }
  if (status === 409 || status === 412) {
    return ERROR_TOAST_KEYS.conflict;
  }
  return status >= SERVER_ERROR_STATUS ? ERROR_TOAST_KEYS.server : ERROR_TOAST_KEYS.other;
}

/**
 * Turns a failed `/api` request into one error toast (AC-DATA-05). It sits outside the retry
 * (AD-12), so it sees only the last failure. A request that handles its own error sets
 * `SKIP_ERROR_TOAST`. The error still reaches the caller.
 */
export const errorToastInterceptor: HttpInterceptorFn = (req, next) => {
  const toasts = inject(ToastService);
  if (!isApiUrl(req.url) || req.context.get(SKIP_ERROR_TOAST)) {
    return next(req);
  }
  return next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        toasts.show(toastKeyFor(error.status), 'error');
      }
      return throwError(() => error);
    }),
  );
};
