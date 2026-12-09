import { expect, test } from '@playwright/test';

import { checkPage } from './support/page-checks';
import { BOX_TOLERANCE_PX, expectColor } from './support/tokens';

// Maritime Logistics Corp is account 3 of the Mock API's seed: the account of the design.
const ACCOUNT_PATH = '/accounts/3';
const ACCOUNT_NAME = 'Maritime Logistics Corp';

test('AC-A11Y-10 AC-UI-03 /accounts/3 has no serious axe violation and no horizontal scroll at 1920, 1280, 1024 and 768 px', async ({
  page,
}) => {
  await checkPage(page, ACCOUNT_PATH, {
    ready: page.getByRole('heading', { level: 1, name: ACCOUNT_NAME }),
  });
});

test.describe('the resolver', () => {
  test('AC-ACCT-01 opens the page only once the account is loaded: the name shows when the page does', async ({
    page,
  }) => {
    await page.goto(ACCOUNT_PATH);

    await expect(page.getByRole('heading', { level: 1, name: ACCOUNT_NAME })).toBeVisible();
    await expect(page).toHaveURL(/\/accounts\/3$/);
  });

  test('AC-ACCT-01 an unknown account navigates to /dashboard and shows the error toast "Account not found"', async ({
    page,
  }) => {
    await page.goto('/accounts/9999');

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.locator('app-toast', { hasText: 'Account not found' })).toBeVisible();
    // The interceptor's own toast ("We couldn't find that.") stays away: the resolver handles the 404.
    await expect(page.locator('app-toast', { hasText: "We couldn't find that." })).toHaveCount(0);
  });

  test('AC-ACCT-01 an id that is not a number navigates to /dashboard with the same toast', async ({
    page,
  }) => {
    await page.goto('/accounts/abc');

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.locator('app-toast', { hasText: 'Account not found' })).toBeVisible();
  });
});

test.describe('the breadcrumb', () => {
  test('AC-ACCT-02 reads "Dashboard // Accounts // Maritime Logistics Corp", the first two as links and the last as the current page', async ({
    page,
  }) => {
    await page.goto(ACCOUNT_PATH);
    const breadcrumb = page.getByRole('navigation', { name: 'Breadcrumb' });

    await expect(breadcrumb).toHaveText(`Dashboard // Accounts // ${ACCOUNT_NAME}`);
    await expect(breadcrumb.getByRole('link')).toHaveText(['Dashboard', 'Accounts']);
    await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText(ACCOUNT_NAME);
    await expect(breadcrumb.getByRole('link', { name: ACCOUNT_NAME })).toHaveCount(0);
  });

  test('AC-ACCT-02 "Accounts" opens /dashboard at My accounts (AC-SHELL-05, AD-16)', async ({
    page,
  }) => {
    await page.goto(ACCOUNT_PATH);

    await page
      .getByRole('navigation', { name: 'Breadcrumb' })
      .getByRole('link', { name: 'Accounts' })
      .click();

    await expect(page).toHaveURL(/\/dashboard#my-accounts$/);
    await expect(page.locator('#my-accounts')).toBeInViewport();
  });

  test('AC-ACCT-02 "Dashboard" opens /dashboard', async ({ page }) => {
    await page.goto(ACCOUNT_PATH);

    await page
      .getByRole('navigation', { name: 'Breadcrumb' })
      .getByRole('link', { name: 'Dashboard' })
      .click();

    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test('AC-ACCT-02 the current page is in the primary colour, the links in the text colour', async ({
    page,
  }) => {
    await page.goto(ACCOUNT_PATH);
    const breadcrumb = page.getByRole('navigation', { name: 'Breadcrumb' });

    await expectColor(breadcrumb.locator('[aria-current="page"]'), 'color', '#3B82F6');
    await expectColor(breadcrumb.getByRole('link', { name: 'Dashboard' }), 'color', '#E5E7EB');
  });
});

test.describe('the account header', () => {
  test('AC-ACCT-03 shows the logo, the name as the h1, the address, the account number, the broker and the underwriter', async ({
    page,
  }) => {
    await page.goto(ACCOUNT_PATH);

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(ACCOUNT_NAME);
    await expect(page.getByRole('img', { name: `${ACCOUNT_NAME} logo` })).toBeVisible();
    await expect(page.getByText('425 Harbor Boulevard, Suite 300')).toBeVisible();
    await expect(page.getByText('Seattle, WA 98104')).toBeVisible();
    for (const [label, value] of [
      ['Existing account', '54383'],
      ['Broker', 'Marsh McLennan'],
      ['Underwriter', 'Kate Johnson'],
    ] as const) {
      await expect(page.locator('dt', { hasText: label })).toBeVisible();
      await expect(page.locator('dd', { hasText: value })).toBeVisible();
    }
  });

  test('AC-ACCT-03 AC-PERF-05 the logo is 102 px wide and high, as in D-ACCT.account-header, and loads at once', async ({
    page,
  }) => {
    await page.goto(ACCOUNT_PATH);
    const logo = page.getByRole('img', { name: `${ACCOUNT_NAME} logo` });

    const box = await logo.boundingBox();
    if (!box) throw new Error('the logo has no box');
    expect(Math.abs(box.width - 102)).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
    expect(Math.abs(box.height - 102)).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
    await expect(logo).toHaveAttribute('fetchpriority', 'high');
    await expect(logo).not.toHaveAttribute('loading', 'lazy');
  });

  test('AC-ACCT-03 an account without a logo shows its initials in place of the image', async ({
    page,
  }) => {
    await page.goto('/accounts/1');

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('NAMEX Tech Solutions');
    await expect(page.getByRole('img')).toHaveCount(0);
    await expect(page.locator('[data-logo-initials]')).toHaveText('NT');
  });

  test('AC-ACCT-03 the labels are in the muted text colour', async ({ page }) => {
    await page.goto(ACCOUNT_PATH);

    await expectColor(page.locator('dt', { hasText: 'Broker' }), 'color', '#94A3B8');
    await expectColor(page.getByRole('heading', { level: 1 }), 'color', '#E5E7EB');
  });
});

test.describe('the page frame', () => {
  test('AC-PERF-01 the deferred sections are placeholders until the page scrolls to them, then show their slots', async ({
    page,
  }) => {
    await page.goto(ACCOUNT_PATH);
    await expect(page.locator('[data-placeholder="policies-table"]')).toBeAttached();
    await expect(page.locator('[data-slot="policies-table"]')).toHaveCount(0);

    for (const section of ['account-details', 'communication', 'policies-table']) {
      await page
        .locator(`[data-placeholder="${section}"], [data-slot="${section}"]`)
        .scrollIntoViewIfNeeded();
      await expect(page.locator(`[data-slot="${section}"]`)).toBeAttached();
      await expect(page.locator(`[data-placeholder="${section}"]`)).toHaveCount(0);
    }
  });
});
