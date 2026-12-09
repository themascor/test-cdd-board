import type { HttpInterceptorFn } from '@angular/common/http';

/** Sends `If-Match` with the resource's version on every `PUT`, `PATCH` and `DELETE` (AC-DATA-07). */
export const ifMatchInterceptor: HttpInterceptorFn = (_req, _next) => {
  throw new Error('not implemented');
};
