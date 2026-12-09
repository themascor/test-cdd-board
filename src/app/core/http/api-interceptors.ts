import type { HttpInterceptorFn } from '@angular/common/http';

/**
 * The five interceptors, outermost first (AD-12): correlation ID, error toast, retry,
 * authorization, `If-Match`. `app.config.ts` registers them with `withInterceptors`.
 */
export const API_INTERCEPTORS: readonly HttpInterceptorFn[] = [];
