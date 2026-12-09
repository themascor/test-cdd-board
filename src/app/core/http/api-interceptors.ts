import type { HttpInterceptorFn } from '@angular/common/http';

import { authorizationInterceptor } from './authorization/authorization.interceptor';
import { correlationIdInterceptor } from './correlation-id/correlation-id.interceptor';
import { errorToastInterceptor } from './error-toast/error-toast.interceptor';
import { ifMatchInterceptor } from './if-match/if-match.interceptor';
import { retryInterceptor } from './retry/retry.interceptor';

/**
 * The five interceptors, outermost first (AD-12): correlation ID, error toast, retry,
 * authorization, `If-Match`. So one ID covers every retry, and the toast comes only after the
 * last try. `app.config.ts` registers them with `withInterceptors`.
 */
export const API_INTERCEPTORS: readonly HttpInterceptorFn[] = [
  correlationIdInterceptor,
  errorToastInterceptor,
  retryInterceptor,
  authorizationInterceptor,
  ifMatchInterceptor,
];
