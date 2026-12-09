import type { HttpInterceptorFn } from '@angular/common/http';

/** Sends a failed `/api` request again, at most 3 times, with exponential backoff and jitter (AC-DATA-08). */
export const retryInterceptor: HttpInterceptorFn = (_req, _next) => {
  throw new Error('not implemented');
};
