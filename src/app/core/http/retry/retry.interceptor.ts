import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { retry, throwError, timer } from 'rxjs';

import { isApiUrl } from '../api-url.utils';
import { SERVER_ERROR_STATUS } from '../http.constants';
import { MAX_RETRIES, RETRYABLE_STATUSES } from './retry.constants';
import { RETRY_DELAYS } from './retry.tokens';

/** Whether another try can help: no answer, a timeout, a rate limit or a server failure. */
function isRetryable(error: unknown): boolean {
  return (
    error instanceof HttpErrorResponse &&
    (RETRYABLE_STATUSES.includes(error.status) || error.status >= SERVER_ERROR_STATUS)
  );
}

/**
 * Sends a failed `/api` request again, at most 3 times and never a `POST`, only on status 0, 408,
 * 429 or 5xx. Between tries it waits `min(max, base × 2^attempt) × Math.random()`.
 * It sits inside the error toast (AD-12), so the toast shows only after the last try.
 */
export const retryInterceptor: HttpInterceptorFn = (request, next) => {
  const { baseDelayMs, maxDelayMs } = inject(RETRY_DELAYS);
  if (!isApiUrl(request.url) || request.method === 'POST') {
    return next(request);
  }
  return next(request).pipe(
    retry({
      count: MAX_RETRIES,
      // `retryCount` is 1 for the first retry, and the formula's attempt is 0 for it.
      delay: (error: unknown, retryCount) =>
        isRetryable(error)
          ? timer(Math.min(maxDelayMs, baseDelayMs * 2 ** (retryCount - 1)) * Math.random())
          : throwError(() => error),
    }),
  );
};
