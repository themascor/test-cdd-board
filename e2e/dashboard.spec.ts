import { expect, test } from '@playwright/test';

import { checkPage } from './support/page-checks';
import { BOX_TOLERANCE_PX, expectColor } from './support/tokens';

const NOT_AVAILABLE = 'Not available in this demo';

// The three newest items of the Mock API's seed (GET /news?_sort=publishedAt&_order=desc&_limit=3),
// with the colour token of their impact dot (AC-DASH-09).
const NEWS = [
  { title: 'Rate hardening in Cyber market - +15% YoY', dot: '#B93B3B' },
  { title: 'New capacity entering Marine market', dot: '#FDD261' },
  { title: 'Environmental regulatory changes in CA', dot: '#1E40AF' },
] as const;

test('AC-A11Y-10 AC-UI-03 /dashboard has no serious axe violation and no horizontal scroll at 1920, 1280, 1024 and 768 px', async ({
  page,
}) => {
  // The greeting, the page's h1 (AD-17), comes with the header Ticket: wait for the page's own content.
  await checkPage(page, '/dashboard', {
    ready: page.getByRole('heading', { name: 'Quick actions' }),
  });
});

test('AC-UI-03 every scrollable element uses the theme scrollbar colours', async ({ page }) => {
  await page.goto('/dashboard');

  // color.border on color.surface-sunken, as styles.css sets for every element.
  await expect(page.locator('html')).toHaveCSS(
    'scrollbar-color',
    'rgb(49, 59, 84) rgb(12, 15, 23)',
  );
  await expect(page.locator('body')).toHaveCSS(
    'scrollbar-color',
    'rgb(49, 59, 84) rgb(12, 15, 23)',
  );
});

test.describe('Quick actions', () => {
  for (const name of ['New Submission', 'Quote Builder', 'Risk Models', 'Documents Upload']) {
    test(`AC-DASH-08 the ${name} button shows the info toast "${NOT_AVAILABLE}"`, async ({
      page,
    }) => {
      await page.goto('/dashboard');

      await page.getByRole('button', { name, exact: true }).click();

      await expect(page.locator('app-toast', { hasText: NOT_AVAILABLE })).toBeVisible();
    });
  }

  test('AC-DASH-08 the card holds the four buttons in order, in the colour role of a primary action', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    const card = page.getByRole('region', { name: 'Quick actions' });

    await expect(card.getByRole('button')).toHaveText([
      'New Submission',
      'Quote Builder',
      'Risk Models',
      'Documents Upload',
    ]);
    await expectColor(card.getByRole('button').first(), 'background-color', '#3B82F6');
    await expectColor(card.getByRole('button').first(), 'color', '#FFFFFF');
  });
});

test.describe('Market intelligence', () => {
  test('AC-DASH-09 lists the three newest news titles, each with a dot coloured by impact', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    const card = page.getByRole('region', { name: 'Market intelligence' });

    await expect(card.getByRole('listitem')).toHaveText(NEWS.map((item) => item.title));
    for (const [index, item] of NEWS.entries()) {
      await expectColor(
        card.getByRole('listitem').nth(index).locator('[data-impact-dot]'),
        'background-color',
        item.dot,
      );
    }
  });

  test('AC-DASH-09 a failed request shows an error with Retry, and Retry loads the news', async ({
    page,
  }) => {
    let requests = 0;
    await page.route('**/api/news*', async (route) => {
      requests += 1;
      if (requests === 1) await route.fulfill({ status: 400, body: '{}' });
      else await route.continue();
    });
    await page.goto('/dashboard');

    await page.getByRole('button', { name: 'Retry' }).click();

    await expect(
      page.getByRole('region', { name: 'Market intelligence' }).getByRole('listitem'),
    ).toHaveCount(3);
  });
});

test.describe('Page grid at 1920 px', () => {
  test('AC-DASH-08 AC-DASH-09 the Quick actions and Market intelligence cards match their design sizes and share a column', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    const quick = await page.getByRole('region', { name: 'Quick actions' }).boundingBox();
    const market = await page.getByRole('region', { name: 'Market intelligence' }).boundingBox();
    if (!quick || !market) throw new Error('a card has no box');

    // D-DASH.quick-actions: 286 × 265; D-DASH.market-intelligence: 286 × 273.
    expect(Math.abs(quick.width - 286)).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
    expect(Math.abs(quick.height - 265)).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
    expect(Math.abs(market.width - 286)).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
    expect(Math.abs(market.height - 273)).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
    // One column: the same left edge, Market intelligence 13 px below Quick actions.
    expect(Math.abs(market.x - quick.x)).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
    expect(Math.abs(market.y - (quick.y + quick.height + 13))).toBeLessThanOrEqual(
      BOX_TOLERANCE_PX,
    );
  });

  test('AD-16 the My accounts slot is the target of /dashboard#my-accounts', async ({ page }) => {
    await page.goto('/dashboard#my-accounts');

    await expect(page.locator('#my-accounts')).toHaveCount(1);
    await expect(page.locator('#my-accounts')).toBeAttached();
  });
});
