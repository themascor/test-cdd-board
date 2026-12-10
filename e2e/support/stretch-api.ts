// Stretched API responses for the section-overlap check under load (AC-TEST-08, DEC-64, AD-39).

import { type Page } from '@playwright/test';

/**
 * Routes `/api/**` through the real Mock API and stretches what comes back: each top-level list
 * three times as long, each copy with a fresh unique `id`, its named text fields four times as
 * long, and `X-Total-Count` to match. Every request other than a `GET` with a JSON body passes
 * through unchanged.
 */
export function stretchApi(_page: Page): Promise<void> {
  throw new Error('not implemented');
}
