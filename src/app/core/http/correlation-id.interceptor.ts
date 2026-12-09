import type { HttpInterceptorFn } from '@angular/common/http';

/** Sends `X-Correlation-ID`, a new UUID per logical request, outermost so retries share it (AC-DATA-06). */
export const correlationIdInterceptor: HttpInterceptorFn = (_req, _next) => {
  throw new Error('not implemented');
};
