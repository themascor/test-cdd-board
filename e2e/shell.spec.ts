import { expect, test, type Page } from '@playwright/test';

import { checkPage } from './support/page-checks';
import { expectBox, expectColor, expectRadius } from './support/tokens';

const PRIMARY_STRONG = '#1E40AF';
const SURFACE_SUNKEN = '#0C0F17';
const BORDER = '#313B54';
const NAV_TAB_RADIUS_PX = 24;
const NAV_TAB_HEIGHT_PX = 48;

const TAB_NAMES = [
  'Dashboard',
  'Accounts',
  'Brokers',
  'Submissions',
  'Organizations',
  'Goals & Rules',
  'Admin',
] as const;

const SECTIONS = [
  ['/brokers', 'Brokers'],
  ['/submissions', 'Submissions'],
  ['/organizations', 'Organizations'],
  ['/goals-rules', 'Goals & Rules'],
  ['/admin', 'Admin'],
] as const;

function tab(page: Page, name: string) {
  return page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name });
}

/** The names of the tabs marked as the current page. */
async function currentTabs(page: Page): Promise<string[]> {
  const links = page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link');
  const names = await links.evaluateAll((els) =>
    els
      .filter((el) => el.getAttribute('aria-current') === 'page')
      .map((el) => el.textContent.trim()),
  );
  return names;
}

test.describe('the navigation bar at 1920 px', () => {
  test('AC-SHELL-04 shows the seven tabs, in order', async ({ page }) => {
    await page.goto('/dashboard');
    const links = page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link');
    await expect(links).toHaveText([...TAB_NAMES]);
    // Each tab has an icon.
    await expect(links.locator('app-icon svg')).toHaveCount(TAB_NAMES.length);
  });

  test('AC-SHELL-04 marks Dashboard on /dashboard with the active fill', async ({ page }) => {
    await page.goto('/dashboard');
    const dashboard = tab(page, 'Dashboard');
    await expect(dashboard).toHaveAttribute('aria-current', 'page');
    expect(await currentTabs(page)).toEqual(['Dashboard']);
    await expectColor(dashboard, 'background-color', PRIMARY_STRONG);
    await expectRadius(dashboard, NAV_TAB_RADIUS_PX);
  });

  test('AC-SHELL-04 marks Accounts, and not Dashboard, on /accounts/:id', async ({ page }) => {
    await page.goto('/accounts/1');
    await expect(tab(page, 'Accounts')).toHaveAttribute('aria-current', 'page');
    expect(await currentTabs(page)).toEqual(['Accounts']);
    await expectColor(tab(page, 'Accounts'), 'background-color', PRIMARY_STRONG);
    await expectColor(tab(page, 'Dashboard'), 'background-color', SURFACE_SUNKEN);
  });

  test('AC-SHELL-04 draws an inactive tab on the sunken surface with the border colour', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    const brokers = tab(page, 'Brokers');
    await expectColor(brokers, 'background-color', SURFACE_SUNKEN);
    await expectColor(brokers, 'border-top-color', BORDER);
    await expectRadius(brokers, NAV_TAB_RADIUS_PX);
  });

  test('AC-SHELL-04 lays the tab row out at the design position', async ({ page }) => {
    await page.goto('/dashboard');
    // D-DASH.nav: the first tab starts at x 137, y 112 and is 48 px tall. Its width follows the
    // font's metrics (not asserted, tokens.ts), so the box is checked at its own width.
    const first = tab(page, 'Dashboard');
    const width = await first.evaluate((el) => el.getBoundingClientRect().width);
    expect(width).toBeGreaterThan(140);
    expect(width).toBeLessThan(165);
    await expectBox(first, { x: 137, y: 112, w: width, h: NAV_TAB_HEIGHT_PX });
  });

  test('AC-SHELL-04 the Accounts tab links to My accounts on the Dashboard', async ({ page }) => {
    await page.goto('/accounts/1');
    await expect(tab(page, 'Accounts')).toHaveAttribute('href', '/dashboard#my-accounts');
    await tab(page, 'Accounts').click();
    await expect(page).toHaveURL(/\/dashboard#my-accounts$/);
    // On the Dashboard the Accounts tab isn't current (DEC-06).
    expect(await currentTabs(page)).toEqual(['Dashboard']);
  });
});

test.describe('Coming soon pages', () => {
  for (const [path, name] of SECTIONS) {
    test(`AC-SHELL-06 AC-A11Y-01 ${path} names ${name} and marks its tab`, async ({ page }) => {
      await page.goto('/dashboard');
      await tab(page, name).click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
      await expect(page.getByText('Coming soon')).toBeVisible();
      expect(await currentTabs(page)).toEqual([name]);
    });
  }

  test('AC-SHELL-06 AC-A11Y-10 AC-UI-03 a Coming soon page passes the page checks', async ({
    page,
  }) => {
    await checkPage(page, '/brokers', { noCards: true });
  });
});

test.describe('landmarks', () => {
  // The greeting is the h1 on /dashboard (AD-17); the Account page and the Coming soon pages name
  // themselves.
  const pages = [
    { path: '/dashboard', h1s: 1, h1sInMain: 0 },
    { path: '/accounts/1', h1s: 1, h1sInMain: 1 },
    { path: '/admin', h1s: 1, h1sInMain: 1 },
  ];
  for (const { path, h1s, h1sInMain } of pages) {
    test(`AC-A11Y-01 ${path} has header, nav and main landmarks and ${String(h1s)} h1`, async ({
      page,
    }) => {
      await page.goto(path);
      await expect(page.getByRole('main')).toHaveCount(1);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(h1s);
      await expect(page.getByRole('banner')).toHaveCount(1);
      // A page may add its own landmark, such as the Account page's breadcrumb, so count the main one.
      await expect(page.getByRole('navigation', { name: 'Main navigation' })).toHaveCount(1);
      // The page sits inside main, and the nav sits outside it. The Dashboard's h1 is the header's
      // greeting, so it sits outside main.
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveCount(
        h1sInMain,
      );
      await expect(
        page.getByRole('main').getByRole('navigation', { name: 'Main navigation' }),
      ).toHaveCount(0);
    });
  }
});

test.describe('keyboard', () => {
  test('AC-A11Y-02 Tab reaches every nav tab in visual order, each with a visible focus ring', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    await expect(tab(page, 'Admin')).toBeVisible();
    // The header comes first in visual order: the search field, then the avatar button.
    await page.keyboard.press('Tab');
    await expect(page.getByRole('searchbox', { name: 'Search', exact: true })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'AR, account menu' })).toBeFocused();
    for (const name of TAB_NAMES) {
      await page.keyboard.press('Tab');
      const focused = page.locator(':focus');
      await expect(focused).toHaveText(name);
      // The global focus ring: a 2 px solid outline.
      await expect(focused).toHaveCSS('outline-style', 'solid');
      await expect(focused).toHaveCSS('outline-width', '2px');
    }
  });
});

test.describe('the tab row overflowing', () => {
  test('AC-SHELL-07 hides the arrows while every tab fits', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(tab(page, 'Admin')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Scroll tabs left' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Scroll tabs right' })).toHaveCount(0);
  });

  test('AC-SHELL-07 shows the arrows at a narrow width and scrolls the row with them', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 600, height: 900 });
    await page.goto('/dashboard');
    const left = page.getByRole('button', { name: 'Scroll tabs left' });
    const right = page.getByRole('button', { name: 'Scroll tabs right' });
    await expect(left).toBeVisible();
    await expect(right).toBeVisible();

    const row = page.getByRole('navigation', { name: 'Main navigation' }).getByRole('list');
    const scrollLeft = (): Promise<number> => row.evaluate((el) => el.scrollLeft);
    expect(await scrollLeft()).toBe(0);

    await right.click();
    await expect.poll(scrollLeft).toBeGreaterThan(0);
    const afterRight = await scrollLeft();

    await left.click();
    await expect.poll(scrollLeft).toBeLessThan(afterRight);
  });

  test('AC-SHELL-07 the arrows follow the width: gone again once the row fits', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 600, height: 900 });
    await page.goto('/dashboard');
    await expect(page.getByRole('button', { name: 'Scroll tabs right' })).toBeVisible();
    await page.setViewportSize({ width: 1920, height: 1080 });
    await expect(page.getByRole('button', { name: 'Scroll tabs right' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Scroll tabs left' })).toHaveCount(0);
  });

  test('AC-SHELL-07 scrolling to the end brings the last tab into view', async ({ page }) => {
    await page.setViewportSize({ width: 600, height: 900 });
    await page.goto('/dashboard');
    const right = page.getByRole('button', { name: 'Scroll tabs right' });
    await expect(right).toBeVisible();
    // Each click scrolls smoothly: let the row come to rest, until the arrow reports the end.
    for (let i = 0; i < 6; i++) {
      if ((await right.getAttribute('aria-disabled')) === 'true') break;
      await right.click();
      await page.waitForTimeout(500);
    }
    await expect(right).toHaveAttribute('aria-disabled', 'true');
    await expect(tab(page, 'Admin')).toBeInViewport({ ratio: 1 });
  });
});
