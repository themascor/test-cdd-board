import { InjectionToken } from '@angular/core';

import type { RetryDelays } from './models/retry-delays.model';
import { RETRY_DELAY_DEFAULTS } from './retry.constants';

/** The retry delays; tests provide `{ baseDelayMs: 0, maxDelayMs: 0 }` to run them at 0 ms (AD-12). */
export const RETRY_DELAYS = new InjectionToken<RetryDelays>('RETRY_DELAYS', {
  providedIn: 'root',
  factory: () => RETRY_DELAY_DEFAULTS,
});
