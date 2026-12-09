import type { HttpInterceptorFn } from '@angular/common/http';

import { isApiUrl } from '../api-url.utils';
import { IF_MATCH_HEADER, IF_MATCH_METHODS } from './if-match.constants';
import { RESOURCE_VERSION } from './if-match.tokens';

/**
 * Sends `If-Match` with the resource's version on every `PUT`, `PATCH` and `DELETE` (AC-DATA-07).
 * The caller sets the version in the request's `RESOURCE_VERSION` context (AD-12).
 */
export const ifMatchInterceptor: HttpInterceptorFn = (req, next) => {
  const version = req.context.get(RESOURCE_VERSION);
  if (version === undefined || !isApiUrl(req.url) || !IF_MATCH_METHODS.includes(req.method)) {
    return next(req);
  }
  return next(req.clone({ setHeaders: { [IF_MATCH_HEADER]: String(version) } }));
};
