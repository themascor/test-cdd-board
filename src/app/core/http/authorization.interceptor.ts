import type { HttpInterceptorFn } from '@angular/common/http';

/** Sends `Authorization: Bearer mock-token-<role>` on every `/api` request (AC-DATA-04). */
export const authorizationInterceptor: HttpInterceptorFn = (_req, _next) => {
  throw new Error('not implemented');
};
