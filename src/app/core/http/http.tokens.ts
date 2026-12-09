import { HttpContextToken } from '@angular/common/http';
import { InjectionToken } from '@angular/core';

import { RETRY_DELAY_DEFAULTS } from './http.constants';
import type { RetryDelays } from './models/retry-delays.model';

/**
 * Set to `true` on a request that shows its own error, so the error toast stays away: the account
 * resolver, the policy form's 412 and the optimistic writes (AD-12).
 */
export const SKIP_ERROR_TOAST = new HttpContextToken<boolean>(() => false);

/** The version of the resource a write changes; the `If-Match` interceptor sends it (AD-12). */
export const RESOURCE_VERSION = new HttpContextToken<number | undefined>(() => undefined);

/** The retry delays; tests provide `{ baseDelayMs: 0, maxDelayMs: 0 }` to run them at 0 ms (AD-12). */
export const RETRY_DELAYS = new InjectionToken<RetryDelays>('RETRY_DELAYS', {
  providedIn: 'root',
  factory: () => RETRY_DELAY_DEFAULTS,
});
