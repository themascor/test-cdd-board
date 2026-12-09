import { expect, test, type Page } from '@playwright/test';

import { expectBox, expectColor, expectRadius } from './support/tokens';

const ROLE_KEY = 'cdd-board.role';
const SURFACE = '#1E2233';
const BORDER = '#313B54';

// The Mock API's seed: 10 of the 30 work queue items are assigned to Arthur (id 1) and not
// Completed (DEC-14).
const GREETING = 'Hi Arthur, welcome! You have 10 open tasks.';

function avatar(page: Page) {
  return page.getByRole('banner').getByRole('button', { name: 'AR, account menu' });
}

function searchField(page: Page) {
  return page.getByRole('banner').getByRole('searchbox', { name: 'Search' });
}

test.describe('the header at 1920 px', () => {
  test('AC-SHELL-01 the greeting names the session and counts its open tasks', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(GREETING);
  });

  test('AC-SHELL-01 AC-A11Y-01 the greeting is the Dashboard h1, and a paragraph on the Account page', async ({
    page,
  }) => {
    await page.goto('/accounts/1');
    await expect(page.getByRole('banner').getByText(GREETING)).toBeVisible();
    await expect(page.getByRole('banner').getByRole('heading')).toHaveCount(0);
    await expect(page.getByRole('banner').locator('p')).toHaveText(GREETING);
  });

  test('AC-SHELL-01 AC-SHELL-02 AC-SHELL-03 lays the header out as D-DASH.header', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // The header: the full width, 96 px tall, with a 1 px divider along its bottom edge.
    const header = page.getByRole('banner');
    await expectBox(header, { x: 0, y: 0, w: 1920, h: 96 });
    await expectColor(header, 'border-bottom-color', BORDER);
    // The search field: x 1250, y 25, 479 × 48, on the surface colour with a 24 px radius.
    const search = searchField(page);
    await expectBox(search, { x: 1250, y: 25, w: 479, h: 48 });
    await expectColor(search, 'background-color', SURFACE);
    await expectRadius(search, 24);
    // The avatar: a 48 px circle at x 1740, y 25.
    await expectBox(avatar(page), { x: 1740, y: 25, w: 48, h: 48 });
    // `rounded-full` computes to a huge radius, which the box clamps to a circle: half the side.
    const radius = await avatar(page).evaluate((el) =>
      parseFloat(getComputedStyle(el).borderRadius),
    );
    expect(radius).toBeGreaterThanOrEqual(24);
    // The greeting starts at the content column's left edge, level with the search field. It
    // fills the room left of the search, so only its left edge and height are asserted.
    const greeting = page.getByRole('heading', { level: 1 });
    const width = await greeting.evaluate((el) => el.getBoundingClientRect().width);
    await expectBox(greeting, { x: 137, y: 29, w: width, h: 40 });
  });
});

test.describe('search', () => {
  test('AC-SHELL-02 DEC-07 Enter goes to /dashboard with the trimmed term as q', async ({
    page,
  }) => {
    await page.goto('/accounts/1');
    await searchField(page).fill('  NAMEX  ');
    await searchField(page).press('Enter');
    await expect(page).toHaveURL(/\/dashboard\?q=NAMEX$/);
  });

  test('AC-SHELL-02 the term stays in the field until Enter is pressed', async ({ page }) => {
    await page.goto('/dashboard');
    await searchField(page).fill('Marine');
    await expect(page).toHaveURL(/\/dashboard$/);
  });
});

test.describe('the avatar menu', () => {
  test('AC-SHELL-03 shows the initials and offers Underwriter and Viewer', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(avatar(page)).toContainText('AR');
    await avatar(page).click();
    await expect(page.getByRole('menuitem')).toHaveText(['Underwriter', 'Viewer']);
  });

  test('AC-SHELL-03 the role defaults to underwriter', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(avatar(page)).toBeVisible();
    expect(await page.evaluate((key) => localStorage.getItem(key), ROLE_KEY)).toBeNull();
  });

  test('AC-SHELL-03 choosing Viewer is kept in localStorage and survives a reload', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    await avatar(page).click();
    await page.getByRole('menuitem', { name: 'Viewer' }).click();
    await expect(page.getByRole('menu')).toHaveCount(0);
    expect(await page.evaluate((key) => localStorage.getItem(key), ROLE_KEY)).toBe('viewer');

    await page.reload();
    await expect(avatar(page)).toBeVisible();
    expect(await page.evaluate((key) => localStorage.getItem(key), ROLE_KEY)).toBe('viewer');

    await avatar(page).click();
    await page.getByRole('menuitem', { name: 'Underwriter' }).click();
    expect(await page.evaluate((key) => localStorage.getItem(key), ROLE_KEY)).toBe('underwriter');
  });

  test('AC-SHELL-03 AC-A11Y-06 Escape closes the menu and returns focus to the avatar', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    await avatar(page).click();
    await expect(page.getByRole('menu')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);
    await expect(avatar(page)).toBeFocused();
  });
});
