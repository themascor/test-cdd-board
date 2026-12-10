// A slowed API for the skeleton check (AC-TEST-10, AD-40).

import { type Page } from '@playwright/test';

/** How long `slowApi` holds each response unless the test says otherwise. */
export const DEFAULT_API_DELAY_MS = 3000;

/**
 * Routes `/api/**` through a wait of `delayMs`, then on to the real Mock API, so every loading
 * section of a page shows its skeleton for at least that long.
 */
export function slowApi(_page: Page, _delayMs = DEFAULT_API_DELAY_MS): Promise<void> {
  return Promise.reject(new Error('not implemented'));
}
