import type { HttpInterceptorFn } from '@angular/common/http';

import { isApiUrl } from '../api-url.utils';
import { CORRELATION_ID_HEADER } from './correlation-id.constants';

/**
 * Sends `X-Correlation-ID`, a new UUID per logical request (AC-DATA-06). It is the outermost
 * interceptor (AD-12), so every retry of the request carries the same ID.
 */
export const correlationIdInterceptor: HttpInterceptorFn = (req, next) =>
  isApiUrl(req.url)
    ? next(req.clone({ setHeaders: { [CORRELATION_ID_HEADER]: crypto.randomUUID() } }))
    : next(req);
