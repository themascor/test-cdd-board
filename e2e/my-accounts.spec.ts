import { expect, test, type Page } from '@playwright/test';

import { BOX_TOLERANCE_PX, expectColor } from './support/tokens';

/** The fields of an account these tests read from the Mock API. */
interface AccountRecord {
  id: number;
  name: string;
}

/** The first page of accounts, as the Mock API serves it to My accounts (AC-DASH-10). */
async function firstPage(page: Page): Promise<AccountRecord[]> {
  const response = await page.request.get('/api/accounts?_page=1&_limit=10');
  return (await response.json()) as AccountRecord[];
}

/** A row without a fill shows the card's own surface through it. */
const TRANSPARENT = 'rgba(0, 0, 0, 0)';

function table(page: Page) {
  return page.getByRole('table', { name: 'My accounts list' });
}

test.describe('My accounts table', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/dashboard');
    await expect(table(page)).toBeVisible();
  });

  test('AC-DASH-10 shows the first 10 accounts of GET /accounts, one row each, under the 12 headers', async ({
    page,
  }) => {
    const accounts = await firstPage(page);
    expect(accounts).toHaveLength(10);

    await expect(table(page).getByRole('columnheader')).toHaveCount(12);
    const names = table(page).getByRole('row').getByRole('link');
    await expect(names).toHaveText(accounts.map((account) => account.name));
  });

  test('AC-DASH-10 the card spans the content width, starting at the design position', async ({
    page,
  }) => {
    const box = await page.getByRole('region', { name: 'My accounts' }).boundingBox();
    if (!box) throw new Error('the card has no box');

    expect(Math.abs(box.x - 137)).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
    expect(Math.abs(box.width - 1657)).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
  });

  test('AC-DASH-11 the cells use the design colours: premium, loss-ratio pill, status dot, triage and appetite chips', async ({
    page,
  }) => {
    // The first seed account: NAMEX Tech Solutions, 32% loss ratio, Active, High appetite.
    const cells = table(page).getByRole('row').nth(1).getByRole('cell');

    await expectColor(cells.nth(4), 'color', '#3B82F6');
    await expectColor(cells.nth(6).locator('[data-tone]'), 'background-color', '#3BB979');
    await expectColor(cells.nth(8).locator('[data-dot]'), 'background-color', '#3BB979');
    await expectColor(cells.nth(9).locator('span'), 'border-top-color', '#3B82F6');
    await expectColor(cells.nth(10).locator('span').first(), 'border-top-color', '#3B82F6');
    await expect(cells.nth(7)).toHaveText('HIGH');
  });

  test('AC-DASH-18 an account name links to /accounts/<id>', async ({ page }) => {
    const [first] = await firstPage(page);
    if (!first) throw new Error('the seed has no account');

    await table(page).getByRole('link', { name: first.name }).click();

    await expect(page).toHaveURL(new RegExp(`/accounts/${String(first.id)}$`));
  });

  test('AC-DASH-18 the actions menu offers "Open account", which opens that account', async ({
    page,
  }) => {
    const [, second] = await firstPage(page);
    if (!second) throw new Error('the seed has fewer than two accounts');

    await table(page)
      .getByRole('button', { name: `Actions for ${second.name}` })
      .click();
    await page.getByRole('menuitem', { name: 'Open account' }).click();

    await expect(page).toHaveURL(new RegExp(`/accounts/${String(second.id)}$`));
  });

  test('AC-DASH-18 a hovered row and a focused row take the active-row background', async ({
    page,
  }) => {
    const rows = table(page).getByRole('row');
    // The first and third body rows have no fill of their own (the second has one).
    await expect(rows.nth(1)).toHaveCSS('background-color', TRANSPARENT);
    await rows.nth(1).hover();
    await expectColor(rows.nth(1), 'background-color', '#232838');

    await page.mouse.move(0, 0);
    await expect(rows.nth(3)).toHaveCSS('background-color', TRANSPARENT);
    await rows.nth(3).getByRole('link').focus();
    await expectColor(rows.nth(3), 'background-color', '#232838');
  });
});

test.describe('the Accounts tab', () => {
  test('AC-SHELL-05 clicked from a Coming soon page, it opens the Dashboard with My accounts in view', async ({
    page,
  }) => {
    // A short window keeps My accounts below the fold, so the tab has to scroll it into view.
    await page.setViewportSize({ width: 1920, height: 600 });
    await page.goto('/brokers');
    await expect(page.getByRole('heading', { level: 1, name: 'Brokers' })).toBeVisible();

    await page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'Accounts' })
      .click();

    await expect(page).toHaveURL(/\/dashboard#my-accounts$/);
    await expect(page.getByRole('heading', { name: 'My accounts' })).toBeInViewport();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  });
});
