import type { HttpInterceptorFn } from '@angular/common/http';

import { isApiUrl } from '../api-url.utils';
import { CORRELATION_ID_HEADER } from './correlation-id.constants';

/**
 * Sends `X-Correlation-ID`, a new UUID per logical request. It is the outermost
 * interceptor (AD-12), so every retry of the request carries the same ID.
 */
export const correlationIdInterceptor: HttpInterceptorFn = (request, next) =>
  isApiUrl(request.url)
    ? next(request.clone({ setHeaders: { [CORRELATION_ID_HEADER]: crypto.randomUUID() } }))
    : next(request);
