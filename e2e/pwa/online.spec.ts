import { expect, test, type Page } from '@playwright/test';

import { visitAndReveal, waitForAppFrameCached } from './support';

// Maritime Logistics Corp is account 3 of the Mock API's seed.
const PAGES = [
  { name: '/dashboard', path: '/dashboard' },
  { name: '/accounts/:id', path: '/accounts/3' },
];
const BANNER_TEXT = "You're offline: showing the last loaded data";
const PROMPT_TEXT = 'A new version is available';

const notices = (page: Page) =>
  page.getByRole('status').filter({ hasText: new RegExp(`${BANNER_TEXT}|${PROMPT_TEXT}`) });

test.describe('online, with the service worker in control', () => {
  for (const { name, path } of PAGES) {
    test(`AC-PWA-13 ${name} shows neither the offline banner nor the new-version prompt`, async ({
      page,
    }) => {
      await page.goto('/');
      await waitForAppFrameCached(page);

      await visitAndReveal(page, path);

      await expect(notices(page)).toHaveCount(0);
      await expect(page.getByText(BANNER_TEXT)).toHaveCount(0);
      await expect(page.getByText(PROMPT_TEXT)).toHaveCount(0);
    });
  }
});
