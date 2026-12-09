import type { HttpInterceptorFn } from '@angular/common/http';

/** Turns a failed `/api` request into one error toast, unless the request opted out (AC-DATA-05). */
export const errorToastInterceptor: HttpInterceptorFn = (_req, _next) => {
  throw new Error('not implemented');
};
