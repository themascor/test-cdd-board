import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

import { expectBox, expectColor, expectRadius } from './support/tokens';

// Maritime Logistics Corp is account 3 of the Mock API's seed: the account of the design.
const ACCOUNT_PATH = '/accounts/3';

/** The Performance Metrics card a heading titles. */
function metricCard(page: Page, name: string): Locator {
  return page.locator('[data-metric-card]', {
    has: page.getByRole('heading', { level: 3, name, exact: true }),
  });
}

test.describe('Performance Metrics', () => {
  test('AC-ACCT-05 AC-ACCT-06 shows the four cards with the account metrics', async ({ page }) => {
    await page.goto(ACCOUNT_PATH);

    await expect(metricCard(page, 'Winnability')).toContainText('Very Strong');
    await expect(metricCard(page, 'Loss Ratio')).toContainText('25%');
    await expect(metricCard(page, 'Loss Ratio')).toContainText('vs 42% target');
    await expect(metricCard(page, 'Premium Growth')).toContainText('12.4%');
    await expect(metricCard(page, 'Premium Growth')).toContainText('YoY increase');
    await expect(metricCard(page, 'Premium Growth')).toContainText('$123M vs $150M Target');
  });

  test('AC-ACCT-07 charts the top three lines of the seed policies as shares of their total premium', async ({
    page,
  }) => {
    await page.goto(ACCOUNT_PATH);

    const table = page.getByRole('table', { name: 'Exposure Distribution' });
    await expect(table.getByRole('row')).toHaveText([
      /Line\s*Share/,
      /Marine Cargo\s*51\.4%/,
      /Umbrella\s*22\.6%/,
      /General Liability\s*14\.4%/,
    ]);
    await expect(page.locator('[data-bar]')).toHaveText([
      'Marine Cargo: 51.4%',
      'Umbrella: 22.6%',
      'General Liability: 14.4%',
    ]);
  });

  test('AC-ACCT-05 "See all factors" scrolls to the Winnability panel and focuses it', async ({
    page,
  }) => {
    await page.goto(ACCOUNT_PATH);

    await page.getByRole('button', { name: /See all factors/ }).click();

    const panel = page.locator('#winnability');
    await expect(panel).toBeFocused();
    await expect(panel).toBeInViewport();
    await expect(panel).toHaveAttribute('role', 'tabpanel');
  });

  for (const link of ['View history', 'View trend']) {
    test(`AC-ACCT-06 "${link}" shows the info toast`, async ({ page }) => {
      await page.goto(ACCOUNT_PATH);

      await page.getByRole('button', { name: new RegExp(link) }).click();

      await expect(
        page.locator('app-toast', { hasText: 'Not available in this demo' }),
      ).toBeVisible();
    });
  }

  test('AC-ACCT-06 AC-ACCT-07 the cards match D-ACCT.performance-metrics: boxes, surface and border colours, radius', async ({
    page,
  }) => {
    await page.goto(ACCOUNT_PATH);
    await expect(page.locator('[data-bar]')).toHaveCount(3);

    const cards = [
      [metricCard(page, 'Winnability'), { x: 134, y: 449, w: 378, h: 240 }],
      [metricCard(page, 'Loss Ratio'), { x: 528, y: 449, w: 378, h: 240 }],
      [metricCard(page, 'Premium Growth'), { x: 922, y: 449, w: 378, h: 240 }],
      [page.locator('app-exposure-chart section').first(), { x: 1316, y: 449, w: 472, h: 179 }],
    ] as const;
    for (const [card, rect] of cards) {
      await expectBox(card, rect);
      await expectColor(card, 'background-color', '#1E2233');
      await expectColor(card, 'border-top-color', '#313B54');
      await expectRadius(card, 24);
    }
  });
});

/** The pixels the Exposure Distribution card's contents lie past its border box, at the right or bottom. */
async function exposureOverflow(page: Page): Promise<{ right: number; bottom: number }> {
  return page
    .locator('app-exposure-chart section')
    .first()
    .evaluate((card) => {
      const box = card.getBoundingClientRect();
      const inner = { right: box.right - 1, bottom: box.bottom - 1 };
      let right = 0;
      let bottom = 0;
      for (const part of card.querySelectorAll('[data-bar], [data-track], [data-label]')) {
        const rect = part.getBoundingClientRect();
        right = Math.max(right, rect.right - inner.right);
        bottom = Math.max(bottom, rect.bottom - inner.bottom);
      }
      return { right, bottom };
    });
}

test.describe('Exposure Distribution layout', () => {
  for (const width of [768, 1280, 1920]) {
    test(`AC-ACCT-24 every label and bar lies inside the card's border at ${String(width)} px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 1080 });
      await page.goto(ACCOUNT_PATH);
      await expect(page.locator('[data-bar]')).toHaveCount(3);

      const overflow = await exposureOverflow(page);

      expect(overflow.right).toBeLessThanOrEqual(0);
      expect(overflow.bottom).toBeLessThanOrEqual(0);
    });
  }

  test("AC-ACCT-24 at 1920 px the seed's three tracks share the design's 234 px width", async ({
    page,
  }) => {
    await page.goto(ACCOUNT_PATH);
    await expect(page.locator('[data-bar]')).toHaveCount(3);

    const widths = await page
      .locator('[data-track]')
      .evaluateAll((tracks) => tracks.map((t) => Math.round(t.getBoundingClientRect().width)));

    expect(widths).toEqual([234, 234, 234]);
  });

  test('AC-ACCT-24 a long line name ends with an ellipsis on one line, and its track keeps at least 80 px, at 768, 1280 and 1920 px', async ({
    page,
  }) => {
    const longLine = 'Environmental Impairment Liability and Pollution Legal Expense';
    await page.route('**/api/policies*', async (route) => {
      const response = await route.fetch();
      const policies = (await response.json()) as { lob: string }[];
      const [first] = policies;
      if (first) first.lob = longLine;
      await route.fulfill({ response, json: policies });
    });
    for (const width of [768, 1280, 1920]) {
      await page.setViewportSize({ width, height: 1080 });
      await page.goto(ACCOUNT_PATH);
      await expect(page.locator('[data-bar]')).toHaveCount(3);

      const overflow = await exposureOverflow(page);
      const label = page.locator('[data-label]', { hasText: longLine });
      const labelBox = await label.evaluate((el) => ({
        clipped: el.scrollWidth > el.clientWidth,
        lines: Math.round(
          el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight),
        ),
        textOverflow: getComputedStyle(el).textOverflow,
      }));
      const trackWidths = await page
        .locator('[data-track]')
        .evaluateAll((tracks) => tracks.map((t) => t.getBoundingClientRect().width));

      expect(overflow.right, `at ${String(width)} px`).toBeLessThanOrEqual(0);
      expect(labelBox, `at ${String(width)} px`).toEqual({
        clipped: true,
        lines: 1,
        textOverflow: 'ellipsis',
      });
      for (const trackWidth of trackWidths) expect(trackWidth).toBeGreaterThanOrEqual(80);
      // The card's table keeps the full name.
      await expect(
        page.getByRole('table', { name: 'Exposure Distribution' }).getByText(longLine),
      ).toHaveCount(1);
    }
  });
});

test.describe('Policies', () => {
  test('AC-ACCT-08 shows one card per policy of the account, as in the seed', async ({ page }) => {
    await page.goto(ACCOUNT_PATH);

    await expect(page.getByRole('heading', { level: 2, name: 'Policies' })).toBeVisible();
    const region = page.getByRole('region', { name: 'Policies' });
    await expect(region.getByRole('listitem')).toHaveCount(5);
    await expect(region.getByRole('listitem').first()).toContainText('Marine Cargo');
    await expect(region.getByRole('listitem').first()).toContainText('Premium: $625,000');
    await expect(region.getByRole('listitem').first()).toContainText('Eff.Date: 6/30/2026');
    await expect(region.getByRole('listitem').nth(2)).toContainText('Eff.Date: ---');
    await expect(region.getByRole('listitem').nth(3)).toContainText('Premium: $64,829.83');
  });

  test('AC-ACCT-08 the cards match D-ACCT.policy-cards: container and first card boxes, colours, radii', async ({
    page,
  }) => {
    await page.goto(ACCOUNT_PATH);

    const region = page.getByRole('region', { name: 'Policies' });
    await expect(region.getByRole('listitem')).toHaveCount(5);
    await expectBox(region, { x: 122, y: 814, w: 1666, h: 175 });
    await expectColor(region, 'background-color', '#1E2233');
    await expectColor(region, 'border-top-color', '#313B54');
    await expectRadius(region, 24);

    const first = region.getByRole('listitem').first();
    await expectBox(first, { x: 157, y: 834, w: 311, h: 135 });
    await expectColor(first, 'background-color', '#252A3D');
    await expectRadius(first, 30);
  });

  test('AC-ACCT-08 the row of cards scrolls horizontally when it overflows, and the page does not', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 768, height: 1080 });
    await page.goto(ACCOUNT_PATH);

    const region = page.getByRole('region', { name: 'Policies' });
    await expect(region.getByRole('listitem')).toHaveCount(5);
    const sizes = await region.evaluate((el) => ({
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
      overflowX: getComputedStyle(el).overflowX,
    }));
    expect(sizes.scrollWidth).toBeGreaterThan(sizes.clientWidth);
    expect(sizes.overflowX).toBe('auto');

    await region.focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => region.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);

    const page_ = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(page_.scrollWidth).toBeLessThanOrEqual(page_.clientWidth);
  });

  test('AC-UI-05 AC-UI-03 the metric cards wrap and the page does not scroll sideways at 1280, 1024 and 768 px', async ({
    page,
  }) => {
    for (const width of [1280, 1024, 768]) {
      await page.setViewportSize({ width, height: 1080 });
      await page.goto(ACCOUNT_PATH);
      await expect(page.locator('[data-bar]')).toHaveCount(3);

      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(scrollWidth, `at ${String(width)} px`).toBeLessThanOrEqual(clientWidth);
    }
  });

  test('AC-A11Y-10 an axe scan finds no serious or critical violation in the new sections', async ({
    page,
  }) => {
    await page.goto(ACCOUNT_PATH);
    await expect(page.locator('[data-bar]')).toHaveCount(3);

    const results = await new AxeBuilder({ page })
      .include('[data-slot="performance-metrics"]')
      .include('[data-slot="policy-cards"]')
      .disableRules(['color-contrast'])
      .analyze();

    const failing = results.violations
      .filter((violation) => ['serious', 'critical'].includes(violation.impact ?? ''))
      .map(
        (violation) =>
          `${violation.id}: ${violation.nodes.map((n) => n.target.join(' ')).join(', ')}`,
      );
    expect(failing).toEqual([]);
  });
});
