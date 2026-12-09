// T-45: the content column on wide screens (AD-30, DEC-60).

import { expect, test, type Locator, type Page } from '@playwright/test';

const COLUMN_MAX_WIDTH_PX = 1920;
const MARGIN_TOLERANCE_PX = 1;
const PAGES = ['/dashboard', '/accounts/1'] as const;

/** The three content columns of the shell, found by their `data-content-column` marker. */
function column(page: Page, name: 'header' | 'nav' | 'page'): Locator {
  return page.locator(`[data-content-column="${name}"]`);
}

async function boxOf(locator: Locator): Promise<{ x: number; width: number }> {
  return locator.evaluate((el) => {
    const { x, width } = el.getBoundingClientRect();
    return { x, width };
  });
}

for (const path of PAGES) {
  test.describe(`${path} on a wide screen`, () => {
    test('AC-UI-12 at 2560 px the header spans the window while its content, the navigation bar and the page sit in a centred column', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 2560, height: 1080 });
      await page.goto(path);
      await expect(page.getByText(/welcome! You have/)).toBeVisible();

      // The header's background and divider span the whole window.
      const header = await boxOf(page.getByRole('banner'));
      expect(header.x).toBe(0);
      expect(header.width).toBe(2560);
      const divider = await page
        .getByRole('banner')
        .evaluate((el) => getComputedStyle(el).borderBottomWidth);
      expect(divider).toBe('1px');

      // The page background (color.page with its glow) fills the window.
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth).toBe(2560);

      for (const name of ['header', 'nav', 'page'] as const) {
        const box = await boxOf(column(page, name));
        const rightMargin = 2560 - (box.x + box.width);
        expect(box.width, `${name} column width`).toBeLessThanOrEqual(COLUMN_MAX_WIDTH_PX);
        expect(box.width, `${name} column fills its limit`).toBeGreaterThan(1900);
        expect(Math.abs(box.x - rightMargin), `${name} column margins`).toBeLessThanOrEqual(
          MARGIN_TOLERANCE_PX,
        );
      }
    });

    test('AC-UI-12 at 1920 px the three columns span the window, where the layout is today', async ({
      page,
    }) => {
      await page.goto(path);
      await expect(page.getByText(/welcome! You have/)).toBeVisible();
      for (const name of ['header', 'nav', 'page'] as const) {
        const box = await boxOf(column(page, name));
        expect(box.x, `${name} column left`).toBe(0);
        expect(box.width, `${name} column width`).toBe(1920);
      }
    });
  });
}
