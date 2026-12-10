import { expect, test, type Page } from '@playwright/test';

import { goOffline, goOnline, visitAndReveal, waitForAppFrameCached } from './support';
import { revealDeferredSections } from '../support/page-checks';

// Maritime Logistics Corp is account 3 of the Mock API's seed.
const ACCOUNT_PATH = '/accounts/3';
const ACCOUNT_NAME = 'Maritime Logistics Corp';
const BANNER_TEXT = "You're offline: showing the last loaded data";

const accountsTable = (page: Page) => page.getByRole('table', { name: 'My accounts list' });
const policiesTable = (page: Page) => page.getByRole('table', { name: 'Policies' });
const banner = (page: Page) => page.getByRole('status').filter({ hasText: BANNER_TEXT });

/** Installs the worker, then visits both pages online so it caches their data. */
async function visitBothPagesOnline(page: Page): Promise<void> {
  await page.goto('/');
  await waitForAppFrameCached(page);
  await visitAndReveal(page, '/dashboard');
  await expect(accountsTable(page)).toBeVisible();
  await visitAndReveal(page, ACCOUNT_PATH);
  await expect(policiesTable(page)).toBeVisible();
}

test.describe('the offline banner in the production build', () => {
  test('AC-PWA-10 online there is no banner', async ({ page }) => {
    await page.goto('/dashboard');
    await page.locator('h1').first().waitFor();

    await expect(banner(page)).toHaveCount(0);
  });

  test('AC-PWA-10 going offline shows the banner under the navigation bar on the dashboard, with the last loaded data, and going online removes it', async ({
    page,
    context,
  }) => {
    await visitBothPagesOnline(page);
    await page.goto('/dashboard');
    await revealDeferredSections(page);
    await expect(accountsTable(page)).toBeVisible();
    const rowsBefore = await accountsTable(page).getByRole('row').count();

    await goOffline(context);

    await expect(banner(page)).toBeVisible();
    const navBottom = await page
      .getByRole('navigation', { name: 'Main navigation' })
      .evaluate((el) => el.getBoundingClientRect().bottom);
    const bannerBox = await banner(page).boundingBox();
    expect(bannerBox?.y).toBeGreaterThanOrEqual(navBottom);
    await expect(accountsTable(page).getByRole('row')).toHaveCount(rowsBefore);

    await goOnline(context);

    await expect(banner(page)).toHaveCount(0);
  });

  test('AC-PWA-10 a reload while offline shows the banner on both pages, with their last loaded data, and going online removes it', async ({
    page,
    context,
  }) => {
    await visitBothPagesOnline(page);

    await goOffline(context);
    try {
      await page.goto('/dashboard');
      await revealDeferredSections(page);
      await expect(banner(page)).toBeVisible();
      await expect(accountsTable(page)).toBeVisible();

      await page.goto(ACCOUNT_PATH);
      await revealDeferredSections(page);
      await expect(banner(page)).toBeVisible();
      await expect(
        page.getByRole('heading', { level: 1, name: ACCOUNT_NAME, exact: true }),
      ).toBeVisible();
      await expect(policiesTable(page)).toBeVisible();
    } finally {
      await goOnline(context);
    }

    await expect(banner(page)).toHaveCount(0);
  });
});
