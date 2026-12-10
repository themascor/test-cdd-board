// A slowed API for the skeleton check (AC-TEST-10, AD-40).

import { type Page } from '@playwright/test';

/** How long `slowApi` holds each response unless the test says otherwise. */
export const DEFAULT_API_DELAY_MS = 3000;

/**
 * Routes `/api/**` through a wait of `delayMs`, then on to the real Mock API, so every loading
 * section of a page shows its skeleton for at least that long. Every request is delayed, so a
 * page that waits for its data before it activates (the Account page's resolver) still finishes.
 */
export async function slowApi(page: Page, delayMs = DEFAULT_API_DELAY_MS): Promise<void> {
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      try {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        await route.continue();
      } catch (error) {
        // A request still waiting when the page closes has no one left to answer.
        if (!page.isClosed()) throw error;
      }
    },
  );
}
