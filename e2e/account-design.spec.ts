// T-32: the Account page against its design (AC-ACCT-23, AD-13), its tablet layout (AC-UI-05, DEC-28)
// and the Tab order across the whole page (AC-A11Y-02).
//
// The design rectangles below are the containers' outer edges as `extract-tokens.mjs --region
// D-ACCT.<name>` reports them (a stroke is centred on the shape edge, so the outer box is half a
// pixel larger on each side). The Spec's crops are wider: they add the page margin around a card.
//
// Maritime Logistics Corp is account 3 of the Mock API's seed: the account of the design. Its seed
// differs from the design's sample data in places the Spec accepts (DEC-24: four body lines on a new
// message; a fifth policy, Property), so the boxes those rows change are checked as minimums.

import { expect, test, type Locator, type Page } from '@playwright/test';

import { checkPage } from './support/page-checks';
import {
  BOX_TOLERANCE_PX,
  expectBox,
  expectColor,
  expectRadius,
  type DesignRect,
} from './support/tokens';

const ACCOUNT_PATH = '/accounts/3';

const SURFACE = '#1E2233';
const SURFACE_RAISED = '#252A3D';
const BORDER = '#313B54';
const PRIMARY_STRONG = '#1E40AF';
const WARNING = '#FDD261';
const SUCCESS = '#3BB979';
const CARD_RADIUS_PX = 24;
const INNER_CARD_RADIUS_PX = 30;
/** The Accounts tab: 4.3 px left of the design's, from the shell's 8 px tab gap. */
const NAV_TAB_TOLERANCE_PX = 5;
/** AD-13: container rectangles within 2 px of the design. */
const AD13_TOLERANCE_PX = 2;

/**
 * Every deferred block (`@defer (on viewport)`) renders when its placeholder scrolls into view, so
 * each is scrolled to, then the page returns to the top: the page then reads as one tall document.
 */
async function openAccount(page: Page, width?: number): Promise<void> {
  if (width !== undefined) await page.setViewportSize({ width, height: 1080 });
  await page.goto(ACCOUNT_PATH);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Maritime Logistics Corp' }),
  ).toBeVisible();
  for (const slot of ['account-details', 'communication', 'policies-table']) {
    await page
      .locator(`[data-placeholder="${slot}"], [data-slot="${slot}"]`)
      .scrollIntoViewIfNeeded();
    await expect(page.locator(`[data-slot="${slot}"]`)).toBeVisible();
  }
  await expect(page.getByRole('tabpanel')).toContainText('Your score: 82%');
  await expect(page.locator('[data-slot="communication"] article')).toHaveCount(4);
  await expect(page.locator('[data-slot="policies-table"]').getByRole('row')).not.toHaveCount(0);
  await expect(page.locator('app-exposure-chart [data-bar]')).toHaveCount(3);
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
}

function slot(page: Page, name: string): Locator {
  return page.locator(`[data-slot="${name}"]`);
}

/** The card a heading titles. */
function cardTitled(page: Page, name: string): Locator {
  return page.getByRole('heading', { name, exact: true }).locator('xpath=ancestor::section[1]');
}

function metricCard(page: Page, name: string): Locator {
  return page.locator('[data-metric-card]', {
    has: page.getByRole('heading', { level: 3, name, exact: true }),
  });
}

/** A container: its rectangle, fill, border and radius equal the design's. */
async function expectContainer(
  locator: Locator,
  rect: DesignRect,
  look: { fill: string; border?: string; radius: number },
  tolerance = AD13_TOLERANCE_PX,
): Promise<void> {
  await expectBox(locator, rect, tolerance);
  await expectColor(locator, 'background-color', look.fill);
  if (look.border) await expectColor(locator, 'border-top-color', look.border);
  await expectRadius(locator, look.radius);
}

/** The element's page-coordinate box. */
async function pageBox(locator: Locator): Promise<DesignRect> {
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x + window.scrollX, y: r.y + window.scrollY, w: r.width, h: r.height };
  });
}

test.describe('AC-ACCT-23 the Account page at 1920 px', () => {
  test('AC-ACCT-23 D-ACCT.nav: the Accounts tab sits where the design draws it, filled primary-strong', async ({
    page,
  }) => {
    await openAccount(page);
    const tab = page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'Accounts' });

    // The shell lays its tabs 8 px apart where the design leaves about 13, so the Accounts tab, the
    // second, starts 4.3 px left of the design's (T-11 owns the shell; the verdict is `minor`).
    await expectBox(tab, { x: 299, y: 112, w: 140, h: 48 }, NAV_TAB_TOLERANCE_PX);
    await expectColor(tab, 'background-color', PRIMARY_STRONG);
    await expectRadius(tab, CARD_RADIUS_PX);
    await expect(tab).toHaveAttribute('aria-current', 'page');
  });

  test('AC-ACCT-23 D-ACCT.account-header: the logo circle sits where the design draws it', async ({
    page,
  }) => {
    await openAccount(page);
    const logo = page.getByRole('img', { name: /Maritime Logistics Corp/ });

    await expectBox(logo, { x: 134, y: 257, w: 102, h: 102 }, AD13_TOLERANCE_PX);
  });

  test('AC-ACCT-23 D-ACCT.needs-attention: the panel has the design rectangle, surface, warning border and radius', async ({
    page,
  }) => {
    await openAccount(page);
    const panel = page.getByRole('region', { name: 'Needs Attention' });

    await expectContainer(
      panel,
      { x: 1077, y: 209, w: 711, h: 150 },
      { fill: SURFACE, border: WARNING, radius: CARD_RADIUS_PX },
    );
  });

  test('AC-ACCT-23 D-ACCT.performance-metrics: the four cards have the design rectangles, surface, border and radius', async ({
    page,
  }) => {
    await openAccount(page);

    for (const [card, rect] of [
      [metricCard(page, 'Winnability'), { x: 134, y: 449, w: 378, h: 240 }],
      [metricCard(page, 'Loss Ratio'), { x: 528, y: 449, w: 378, h: 240 }],
      [metricCard(page, 'Premium Growth'), { x: 922, y: 449, w: 378, h: 240 }],
      [page.locator('app-exposure-chart section').first(), { x: 1316, y: 449, w: 472, h: 179 }],
    ] as const) {
      await expectContainer(card, rect, { fill: SURFACE, border: BORDER, radius: CARD_RADIUS_PX });
    }
  });

  test('AC-ACCT-23 D-ACCT.policy-cards: the container and the first policy card have the design rectangles, colours and radii', async ({
    page,
  }) => {
    await openAccount(page);
    const region = slot(page, 'policy-cards').getByRole('region', { name: 'Policies' });
    const first = region.getByRole('listitem').first();

    await expectContainer(
      region,
      { x: 122, y: 814, w: 1666, h: 175 },
      { fill: SURFACE, border: BORDER, radius: CARD_RADIUS_PX },
    );
    await expectContainer(
      first,
      { x: 157, y: 834, w: 311, h: 135 },
      { fill: SURFACE_RAISED, radius: INNER_CARD_RADIUS_PX },
      // The design sizes its policy cards by hand (311, 355, 331 and 331 px for four names of similar
      // length); the app sizes them by their text, so a card's width is checked to 4 px.
      BOX_TOLERANCE_PX,
    );
  });

  test('AC-ACCT-23 D-ACCT.account-status: the stepper card has the design rectangle, surface, border and radius', async ({
    page,
  }) => {
    await openAccount(page);

    await expectContainer(
      page.getByRole('list', { name: 'Account Status' }),
      { x: 137, y: 1073, w: 961, h: 160 },
      { fill: SURFACE, border: BORDER, radius: CARD_RADIUS_PX },
    );
  });

  test('AC-ACCT-23 D-ACCT.compliance: the checklist card has the design rectangle, surface, border and radius', async ({
    page,
  }) => {
    await openAccount(page);

    await expectContainer(
      slot(page, 'compliance').locator('section > div').last(),
      { x: 1114, y: 1073, w: 674, h: 160 },
      { fill: SURFACE, border: BORDER, radius: CARD_RADIUS_PX },
    );
  });

  test('AC-ACCT-23 D-ACCT.details-nav: the Account Details card and its navigation panel have the design rectangles, colours and radii', async ({
    page,
  }) => {
    await openAccount(page);
    const card = page.locator('section[aria-labelledby="account-details-title"] > div');
    const nav = page.getByRole('tablist').locator('> div').first();

    await expectContainer(
      card,
      { x: 142, y: 1367, w: 1646, h: 1053 },
      { fill: SURFACE, border: BORDER, radius: CARD_RADIUS_PX },
    );
    await expectContainer(
      nav,
      { x: 165, y: 1401, w: 346, h: 301 },
      { fill: SURFACE_RAISED, radius: 12 },
    );
  });

  test('AC-ACCT-23 D-ACCT.winnability-summary: the three cards have the design rectangles, surface and radius', async ({
    page,
  }) => {
    await openAccount(page);

    for (const [name, rect] of [
      ['Overall Score', { x: 563, y: 1494, w: 359, h: 151 }],
      ['Historical trend', { x: 930, y: 1494, w: 352, h: 151 }],
      ['Position', { x: 1290, y: 1499, w: 455, h: 151 }],
    ] as const) {
      await expectContainer(cardTitled(page, name), rect, {
        fill: SURFACE_RAISED,
        radius: INNER_CARD_RADIUS_PX,
      });
    }
  });

  test('AC-ACCT-23 D-ACCT.winnability-factors: the Increasing and Decreasing cards have the design rectangles, surface and radius', async ({
    page,
  }) => {
    await openAccount(page);

    for (const [name, rect] of [
      ['Increasing Winnability', { x: 563, y: 1669, w: 587, h: 384 }],
      ['Decreasing Winnability', { x: 1158, y: 1669, w: 587, h: 384 }],
    ] as const) {
      await expectContainer(cardTitled(page, name), rect, {
        fill: SURFACE_RAISED,
        radius: INNER_CARD_RADIUS_PX,
      });
    }
  });

  test('AC-ACCT-23 D-ACCT.recommendations: the card and the Apply buttons have the design rectangles, colours and radii', async ({
    page,
  }) => {
    await openAccount(page);

    await expectContainer(
      cardTitled(page, 'AI-Powered Recommendations'),
      { x: 563, y: 2077, w: 1201, h: 302 },
      { fill: SURFACE_RAISED, radius: INNER_CARD_RADIUS_PX },
    );
    const apply = page.getByRole('button', { name: /^Apply/ });
    await expect(apply).toHaveCount(2);
    // The design centres the first button on its text block and the second a little lower; the app
    // centres both on theirs, so the buttons' vertical positions are judged with `visual-check` and
    // their column, size, fill and radius are asserted here.
    for (const i of [0, 1]) {
      const box = await pageBox(apply.nth(i));
      expect(Math.abs(box.x - 1544)).toBeLessThanOrEqual(AD13_TOLERANCE_PX);
      expect(Math.abs(box.w - 177)).toBeLessThanOrEqual(AD13_TOLERANCE_PX);
      expect(Math.abs(box.h - 58)).toBeLessThanOrEqual(AD13_TOLERANCE_PX);
      await expectColor(apply.nth(i), 'background-color', SUCCESS);
      await expectRadius(apply.nth(i), 29);
    }
  });

  test('AC-ACCT-23 D-ACCT.communication: the panel and the first message card have the design rectangles, colours and radii', async ({
    page,
  }) => {
    await openAccount(page);
    const panel = page.locator('[data-slot="communication"] > app-communication > section > div');
    const fresh = slot(page, 'communication')
      .locator('article')
      .filter({ has: page.getByRole('heading', { level: 3, name: /^Policy Renewal/ }) });

    // The design's second new card shows two body lines where AC-ACCT-15 allows four, so the panel is
    // taller than the design's 727 px, never shorter.
    const box = await pageBox(panel);
    expect(Math.abs(box.x - 142)).toBeLessThanOrEqual(AD13_TOLERANCE_PX);
    expect(Math.abs(box.y - 2524)).toBeLessThanOrEqual(AD13_TOLERANCE_PX);
    expect(Math.abs(box.w - 1646)).toBeLessThanOrEqual(AD13_TOLERANCE_PX);
    expect(box.h).toBeGreaterThanOrEqual(727 - AD13_TOLERANCE_PX);
    await expectColor(panel, 'background-color', SURFACE);
    await expectColor(panel, 'border-top-color', BORDER);
    await expectRadius(panel, CARD_RADIUS_PX);
    await expectContainer(
      fresh,
      { x: 178, y: 2616, w: 779, h: 304 },
      { fill: SURFACE_RAISED, border: PRIMARY_STRONG, radius: 29 },
    );
  });

  test('AC-ACCT-23 D-ACCT.policies-table: the card has the design position and width, and the height of at least the design', async ({
    page,
  }) => {
    await openAccount(page);
    const card = slot(page, 'policies-table').locator('section > div').first();

    // The design lists four policies; the seed has a fifth (Property), so the card is taller.
    const box = await pageBox(card);
    expect(Math.abs(box.x - 142)).toBeLessThanOrEqual(AD13_TOLERANCE_PX);
    expect(Math.abs(box.w - 1646)).toBeLessThanOrEqual(AD13_TOLERANCE_PX);
    expect(box.h).toBeGreaterThanOrEqual(461 - AD13_TOLERANCE_PX);
    // It starts where the design draws it, plus what the Communication panel grew by (the second new
    // message shows four body lines where the design shows two: 29 px).
    expect(box.y).toBeGreaterThanOrEqual(3354 - AD13_TOLERANCE_PX);
    expect(box.y).toBeLessThanOrEqual(3354 + 29 + AD13_TOLERANCE_PX);
    await expectColor(card, 'background-color', SURFACE);
    await expectColor(card, 'border-top-color', BORDER);
    await expectRadius(card, CARD_RADIUS_PX);
  });
});

test.describe('AC-UI-05 the tablet layout, 768 to 1279 px (DEC-28)', () => {
  for (const width of [768, 1024, 1279]) {
    test(`AC-UI-05 AC-UI-03 at ${String(width)} px the card rows wrap inside the viewport and the page does not scroll sideways`, async ({
      page,
    }) => {
      await openAccount(page, width);

      // Needs Attention goes under the header, and Compliance under Account Status (they share a row from 1280 px).
      const header = await pageBox(page.locator('app-account-header'));
      const attention = await pageBox(slot(page, 'needs-attention'));
      expect(attention.y, 'Needs Attention under the header').toBeGreaterThanOrEqual(
        header.y + header.h - 1,
      );
      const status = await pageBox(slot(page, 'account-status'));
      const compliance = await pageBox(slot(page, 'compliance'));
      expect(compliance.y, 'Compliance under Account Status').toBeGreaterThanOrEqual(
        status.y + status.h - 1,
      );

      // The four metric cards wrap onto more than one row, every one inside the viewport.
      const metrics = await slot(page, 'performance-metrics')
        .locator('[data-metric-card], app-exposure-chart section')
        .evaluateAll((els) =>
          els.map((el) => {
            const r = el.getBoundingClientRect();
            return { y: Math.round(r.y + window.scrollY), right: r.right };
          }),
        );
      expect(metrics).toHaveLength(4);
      expect(new Set(metrics.map((m) => m.y)).size, 'rows of metric cards').toBeGreaterThanOrEqual(
        2,
      );
      for (const m of metrics) expect(m.right).toBeLessThanOrEqual(width);

      const docSize = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(docSize.scrollWidth).toBeLessThanOrEqual(docSize.clientWidth);
    });
  }

  test('AC-UI-05 AC-UI-03 at 768 px the policy cards and the Policies table scroll inside their cards', async ({
    page,
  }) => {
    await openAccount(page, 768);

    const scrolls = (name: string): Promise<boolean> =>
      slot(page, name).evaluate((section) =>
        [...section.querySelectorAll('*')].some((el) => {
          const overflowX = getComputedStyle(el).overflowX;
          return (
            (overflowX === 'auto' || overflowX === 'scroll') && el.scrollWidth > el.clientWidth
          );
        }),
      );
    expect([
      { name: 'policy-cards', scrolls: await scrolls('policy-cards') },
      { name: 'policies-table', scrolls: await scrolls('policies-table') },
    ]).toEqual([
      { name: 'policy-cards', scrolls: true },
      { name: 'policies-table', scrolls: true },
    ]);
  });

  test('AC-UI-05 at 1280 px the header and Needs Attention, and Account Status and Compliance, share a row again', async ({
    page,
  }) => {
    await openAccount(page, 1280);

    const header = await pageBox(page.locator('app-account-header'));
    const attention = await pageBox(slot(page, 'needs-attention'));
    expect(attention.x).toBeGreaterThanOrEqual(header.x + header.w - 1);
    expect(Math.abs(attention.y - header.y)).toBeLessThanOrEqual(20);
    const status = await pageBox(slot(page, 'account-status'));
    const compliance = await pageBox(slot(page, 'compliance'));
    expect(compliance.x).toBeGreaterThanOrEqual(status.x + status.w - 1);
    expect(Math.abs(compliance.y - status.y)).toBeLessThanOrEqual(2);
  });
});

test.describe('AC-A11Y-02 keyboard', () => {
  test('AC-A11Y-02 Tab walks the whole Account page in visual order, header to the Policies table, stopping on every focusable element with a visible focus ring', async ({
    page,
  }) => {
    await openAccount(page);
    // The parts in visual order.
    const order = [
      'header',
      'nav',
      'account-header',
      'needs-attention',
      'performance-metrics',
      'policy-cards',
      'account-status',
      'compliance',
      'account-details',
      'communication',
      'policies-table',
    ];
    /** The slack, in px, for controls of one row that don't share a centre line. */
    const ROW_SLACK_PX = 20;

    // The nav's scroll arrows fade out while the row is measured: wait until they are gone.
    await expect(page.getByRole('button', { name: 'Scroll tabs left' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Scroll tabs right' })).toHaveCount(0);
    const focusable = await page.evaluate(() => {
      const list = [
        ...document.querySelectorAll('a[href], button, input, select, textarea, [tabindex]'),
      ].filter(
        (el) =>
          el.getAttribute('tabindex') !== '-1' &&
          !(el as HTMLButtonElement).disabled &&
          el.getClientRects().length > 0 &&
          !el.closest('[aria-hidden="true"], [inert]'),
      );
      (window as unknown as { focusableAtStart: Element[] }).focusableAtStart = list;
      return list.length;
    });

    const stops: {
      part: string;
      label: string;
      ring: string;
      index: number;
      scroller: boolean;
      centreX: number;
      centreY: number;
    }[] = [];
    let leftThePage = false;
    for (let step = 0; step < focusable + 50; step += 1) {
      await page.keyboard.press('Tab');
      const stop = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        let part = el.closest('[data-slot]')?.getAttribute('data-slot') ?? '';
        if (!part && el.closest('app-account-header')) part = 'account-header';
        if (!part && el.closest('header')) part = 'header';
        if (!part && el.closest('nav')) part = 'nav';
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        const known = (window as unknown as { focusableAtStart: Element[] }).focusableAtStart;
        return {
          index: known.indexOf(el),
          scroller:
            ['auto', 'scroll'].some((v) => [style.overflowX, style.overflowY].includes(v)) &&
            (el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth),
          part: part || 'other',
          label: el.getAttribute('aria-label') ?? el.textContent.trim().slice(0, 40),
          ring: `${style.outlineStyle} ${style.outlineWidth}`,
          centreX: rect.x + rect.width / 2,
          centreY: rect.y + window.scrollY + rect.height / 2,
        };
      });
      if (stop === null) {
        leftThePage = true;
        break;
      }
      stops.push(stop);
    }

    // Tab runs out at the end of the page, on exactly the page's focusable elements.
    expect(leftThePage, 'focus leaves the page after its last control').toBe(true);
    // Every focusable element is visited once, in document order (the visual order the checks below
    // confirm); any other stop is a scroll container, which Chromium puts in the Tab order.
    const visited = stops.filter((s) => s.index >= 0).map((s) => s.index);
    expect(visited).toEqual(Array.from({ length: focusable }, (_, i) => i));
    expect(
      stops.filter((s) => s.index < 0 && !s.scroller).map((s) => s.label),
      'stops that are neither focusable elements nor scroll containers',
    ).toEqual([]);
    // Every stop sits in a known part, the parts come in visual order, and none is skipped.
    expect(stops.filter((s) => !order.includes(s.part)).map((s) => s.label)).toEqual([]);
    const indexes = stops.map((s) => order.indexOf(s.part));
    expect(indexes).toEqual([...indexes].sort((a, b) => a - b));
    // Account Status has no stop: its steps aren't interactive.
    expect(new Set(stops.map((s) => s.part))).toEqual(
      new Set(order.filter((part) => part !== 'account-status')),
    );
    // Inside a part, a stop sits below the one before it, or at the top of the next column to its right.
    stops.forEach((stop, i) => {
      const before = stops[i - 1];
      if (before?.part !== stop.part) return;
      const below = stop.centreY >= before.centreY - ROW_SLACK_PX;
      const nextColumn = stop.centreX > before.centreX + ROW_SLACK_PX;
      expect(below || nextColumn, `${stop.part}: "${stop.label}" after "${before.label}"`).toBe(
        true,
      );
    });
    // The global focus ring: a solid 2 px outline.
    expect(stops.filter((s) => s.ring !== 'solid 2px').map((s) => s.label)).toEqual([]);
  });

  test('AC-A11Y-02 AC-UI-03 the Account page passes the page checks', async ({ page }) => {
    await checkPage(page, ACCOUNT_PATH, {
      ready: page.getByRole('heading', { level: 1, name: 'Maritime Logistics Corp' }),
    });
  });
});
