import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

import { expectBox, expectColor, expectRadius } from './support/tokens';

// Maritime Logistics Corp is account 3 of the Mock API's seed: the account of the design.
const ACCOUNT_PATH = '/accounts/3';

/** Account Details sits in a `@defer` block: scrolling to its placeholder renders it. */
async function openAccountDetails(page: Page): Promise<void> {
  await page.goto(ACCOUNT_PATH);
  await page
    .locator('[data-placeholder="account-details"], [data-slot="account-details"]')
    .scrollIntoViewIfNeeded();
  await expect(page.getByRole('tabpanel')).toBeVisible();
}

function tab(page: Page, name: string): Locator {
  return page.getByRole('tab', { name, exact: false });
}

/** The card a heading titles. */
function cardTitled(page: Page, name: string): Locator {
  return page.getByRole('heading', { name, exact: true }).locator('xpath=ancestor::section[1]');
}

test.describe('the side navigation', () => {
  test('AC-ACCT-11 lists DECISION SUPPORT (4) over its four items, then RISK ASSESSMENT (6) and DOCUMENTS AND COMPLIANCE (2), with Winnability selected', async ({
    page,
  }) => {
    await openAccountDetails(page);

    await expect(page.getByRole('heading', { level: 2, name: 'Account Details' })).toBeVisible();
    await expect(page.getByRole('tab')).toHaveText([
      /^DECISION SUPPORT\s*4$/,
      'Winnability',
      'Exposure Review & Suggested Coverage',
      'Portfolio Strategy Alignment',
      'Broker Analytics',
      /^RISK ASSESSMENT\s*6$/,
      /^DOCUMENTS AND COMPLIANCE\s*2$/,
    ]);
    await expect(page.locator('[role="tab"][aria-selected="true"]')).toHaveText('Winnability');
    await expect(tab(page, 'DECISION SUPPORT')).toHaveAttribute('aria-expanded', 'true');
  });

  for (const name of [
    'Exposure Review & Suggested Coverage',
    'Portfolio Strategy Alignment',
    'Broker Analytics',
    'RISK ASSESSMENT',
    'DOCUMENTS AND COMPLIANCE',
  ]) {
    test(`AC-ACCT-11 ${name} shows the info toast`, async ({ page }) => {
      await openAccountDetails(page);

      await tab(page, name).click();

      await expect(
        page.locator('app-toast', { hasText: 'Not available in this demo' }),
      ).toBeVisible();
      await expect(page.locator('[role="tab"][aria-selected="true"]')).toHaveText('Winnability');
    });
  }

  test('AC-A11Y-07 the arrow keys move focus through the tabs and Enter opens the focused one', async ({
    page,
  }) => {
    await openAccountDetails(page);
    await tab(page, 'Winnability').focus();

    await page.keyboard.press('ArrowDown');
    await expect(tab(page, 'Exposure Review')).toBeFocused();
    await page.keyboard.press('End');
    await expect(tab(page, 'DOCUMENTS AND COMPLIANCE')).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(tab(page, 'DECISION SUPPORT')).toBeFocused();
    await expect(tab(page, 'DECISION SUPPORT')).toHaveAttribute('tabindex', '0');
    await expect(tab(page, 'Winnability')).toHaveAttribute('tabindex', '-1');
    await expect(page.locator('app-toast')).toHaveCount(0);

    await page.keyboard.press('Enter');
    await expect(
      page.locator('app-toast', { hasText: 'Not available in this demo' }),
    ).toBeVisible();
  });

  test('AC-A11Y-07 only the selected tab is reached by Tab, and Tab then leaves the list', async ({
    page,
  }) => {
    await openAccountDetails(page);
    await tab(page, 'Winnability').focus();

    await page.keyboard.press('Tab');

    await expect(page.getByRole('tab').and(page.locator(':focus'))).toHaveCount(0);
  });
});

test.describe('the Winnability panel', () => {
  test('AC-ACCT-12 shows the Overall Score and level, the Historical trend with a point per month ending at Now, and the Position bars', async ({
    page,
  }) => {
    await openAccountDetails(page);
    const panel = page.getByRole('tabpanel', { name: 'Winnability' });

    await expect(panel.getByRole('heading', { level: 2, name: 'Winnability' })).toBeVisible();
    const overall = cardTitled(page, 'Overall Score');
    await expect(overall.getByText('82%')).toBeVisible();
    await expect(overall.getByText('Very Strong')).toBeVisible();
    const trend = cardTitled(page, 'Historical trend');
    await expect(trend.locator('svg text')).toHaveText([
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Now',
    ]);
    const position = cardTitled(page, 'Position');
    await expect(position.getByText('Your score: 82%')).toBeVisible();
    await expect(position.getByText('Market Avg: 68%')).toBeVisible();
    await expect(position.getByText('Top competitor: 88%')).toBeVisible();
  });

  test('AC-ACCT-12 AC-CHART-02 each chart has a table of its values for assistive technology', async ({
    page,
  }) => {
    await openAccountDetails(page);

    const trend = page.getByRole('table', { name: 'Historical trend' });
    await expect(trend.locator('tbody tr')).toHaveCount(7);
    await expect(trend.locator('tbody tr').first()).toHaveText(/Jun\s*69\.5%/);
    await expect(trend.locator('tbody tr').last()).toHaveText(/Now\s*82%/);
    const position = page.getByRole('table', { name: 'Position' });
    await expect(position.locator('tbody tr')).toHaveText([
      /Your score\s*82%/,
      /Market Avg\s*68%/,
      /Top competitor\s*88%/,
    ]);
  });
});

test.describe('the design at 1920 px', () => {
  test('AC-ACCT-11 D-ACCT.details-nav: the card, the navigation panel and its colours and radii', async ({
    page,
  }) => {
    await openAccountDetails(page);
    const card = page.locator('section[aria-labelledby="account-details-title"] > div');
    const nav = page.getByRole('tablist').locator('> div').first();

    await expectBox(card, { x: 142, y: 1367, w: 1646, h: 1053 });
    await expectColor(card, 'background-color', '#1E2233');
    await expectColor(card, 'border-top-color', '#313B54');
    await expectRadius(card, 24);
    await expectBox(nav, { x: 165, y: 1401, w: 346, h: 301 });
    await expectColor(nav, 'background-color', '#252A3D');
    await expectRadius(nav, 12);
    await expectColor(tab(page, 'Winnability'), 'color', '#3B82F6');
    await expectColor(tab(page, 'Broker Analytics'), 'color', '#E5E7EB');
  });

  test('AC-ACCT-12 D-ACCT.winnability-summary: the three cards, their colours and radii', async ({
    page,
  }) => {
    await openAccountDetails(page);

    for (const [name, rect] of [
      ['Overall Score', { x: 563, y: 1494, w: 359, h: 151 }],
      ['Historical trend', { x: 930, y: 1494, w: 352, h: 151 }],
      ['Position', { x: 1290, y: 1499.5, w: 455, h: 151 }],
    ] as const) {
      const card = cardTitled(page, name);
      await expectBox(card, rect);
      await expectColor(card, 'background-color', '#252A3D');
      await expectRadius(card, 30);
    }
    await expectColor(
      page.getByRole('heading', { level: 2, name: 'Winnability' }),
      'color',
      '#E5E7EB',
    );
  });
});

test.describe('accessibility and width', () => {
  test('AC-A11Y-10 AC-A11Y-11 AC-CHART-02 Account Details, open, has no serious or critical axe violation', async ({
    page,
  }) => {
    await openAccountDetails(page);
    await expect(cardTitled(page, 'Position').getByText('Your score: 82%')).toBeVisible();

    const results = await new AxeBuilder({ page })
      .include('section[aria-labelledby="account-details-title"]')
      .options({
        rules: {
          'color-contrast': { enabled: false },
          'label-content-name-mismatch': { enabled: true },
        },
      })
      .analyze();

    const failing = results.violations
      .filter((violation) => ['serious', 'critical'].includes(violation.impact ?? ''))
      .map(
        (violation) =>
          `${violation.id}: ${violation.nodes.map((n) => n.target.join(' ')).join(', ')}`,
      );
    expect(failing).toEqual([]);
  });

  for (const width of [1280, 1024, 768]) {
    test(`AC-UI-03 AC-UI-05 Account Details does not scroll the page sideways at ${String(width)} px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 1080 });
      await openAccountDetails(page);
      await expect(cardTitled(page, 'Position').getByText('Your score: 82%')).toBeVisible();

      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    });
  }
});
