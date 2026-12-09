// T-20: the Dashboard against its design (AC-DASH-21, AD-13), its tablet layout (AC-UI-05, DEC-28)
// and the Tab order across the whole page (AC-A11Y-02).
//
// The design rectangles below are the containers' outer edges as `extract-tokens.mjs --region
// D-DASH.<name>` reports them (a stroke is centred on the shape edge, so the outer box is half a
// pixel larger on each side). The Spec's crops are wider: they add the page margin around a card.

import { expect, test, type Locator, type Page } from '@playwright/test';

import { checkPage } from './support/page-checks';
import { expectBox, expectColor, expectRadius, type DesignRect } from './support/tokens';

const SURFACE = '#1E2233';
const BORDER = '#313B54';
const PRIMARY_STRONG = '#1E40AF';
const CARD_RADIUS_PX = 24;
/** AD-13: container rectangles within 2 px of the design. */
const AD13_TOLERANCE_PX = 2;

const WORK_QUEUE: DesignRect = { x: 137, y: 180, w: 1036, h: 551 };
const PORTFOLIO_GOALS: DesignRect = { x: 1189, y: 180, w: 286, h: 551 };
const QUICK_ACTIONS: DesignRect = { x: 1491, y: 180, w: 286, h: 265 };
// The design draws this card 3 px right of the Quick actions card above it (x 1494 against 1491); the
// app keeps one column with a shared left edge, so its x is checked to 3 px, not AD-13's 2 px.
const MARKET_INTELLIGENCE: DesignRect = { x: 1494, y: 458, w: 286, h: 273 };
const MARKET_INTELLIGENCE_X_TOLERANCE_PX = 3;
/** The design shows four rows; the app pages ten (AC-DASH-10), so its height is checked as a minimum. */
const MY_ACCOUNTS: DesignRect = { x: 137, y: 772, w: 1657, h: 395 };
const HEADER: DesignRect = { x: 0, y: 0, w: 1920, h: 96 };
const HEADER_SEARCH: DesignRect = { x: 1250, y: 25, w: 479, h: 48 };
const NAV_DASHBOARD_TAB: DesignRect = { x: 137, y: 112, w: 149, h: 48 };

const CARDS = [
  ['Work Queue', WORK_QUEUE],
  ['Portfolio goals', PORTFOLIO_GOALS],
  ['Quick actions', QUICK_ACTIONS],
  ['Market intelligence', MARKET_INTELLIGENCE],
] as const;

function card(page: Page, name: string): Locator {
  return page.getByRole('region', { name, exact: true });
}

async function openDashboard(page: Page, width?: number): Promise<void> {
  if (width !== undefined) await page.setViewportSize({ width, height: 1080 });
  await page.goto('/dashboard');
  await expect(card(page, 'Quick actions')).toBeVisible();
  // Every section has loaded before anyone presses a key: a late render would drop the focus.
  await expect(
    card(page, 'Work Queue')
      .getByRole('button', { name: /^Actions for/ })
      .first(),
  ).toBeVisible();
  await expect(card(page, 'My accounts').getByRole('link').first()).toBeVisible();
  await expect(card(page, 'Market intelligence').getByRole('listitem')).toHaveCount(3);
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

async function box(locator: Locator): Promise<Box> {
  const b = await locator.boundingBox();
  if (!b) throw new Error('element has no box');
  return { x: b.x, y: b.y, w: b.width, h: b.height };
}

test.describe('AC-DASH-21 the Dashboard at 1920 px', () => {
  test('AC-DASH-21 the header and the navigation bar sit where D-DASH.header and D-DASH.nav draw them', async ({
    page,
  }) => {
    await openDashboard(page);

    await expectBox(page.getByRole('banner'), HEADER, AD13_TOLERANCE_PX);
    const search = page.getByRole('searchbox', { name: 'Search', exact: true });
    await expectBox(search, HEADER_SEARCH, AD13_TOLERANCE_PX);
    await expectColor(search, 'background-color', SURFACE);
    await expectRadius(search, CARD_RADIUS_PX);
    const dashboardTab = page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'Dashboard' });
    await expectBox(dashboardTab, NAV_DASHBOARD_TAB, AD13_TOLERANCE_PX);
    await expectColor(dashboardTab, 'background-color', PRIMARY_STRONG);
  });

  for (const [name, rect] of CARDS) {
    test(`AC-DASH-21 the ${name} card has the design's rectangle, surface colour, border and radius`, async ({
      page,
    }) => {
      await openDashboard(page);
      const region = card(page, name);

      await expectBox(
        region,
        rect,
        name === 'Market intelligence' ? MARKET_INTELLIGENCE_X_TOLERANCE_PX : AD13_TOLERANCE_PX,
      );
      await expectColor(region, 'background-color', SURFACE);
      await expectColor(region, 'border-top-color', BORDER);
      await expectRadius(region, CARD_RADIUS_PX);
    });
  }

  test('AC-DASH-21 the My accounts card has the design position and width, and the height of at least its four rows', async ({
    page,
  }) => {
    await openDashboard(page);
    const region = card(page, 'My accounts');

    const actual = await region.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x + window.scrollX, y: r.y + window.scrollY, w: r.width, h: r.height };
    });
    for (const edge of ['x', 'y', 'w'] as const) {
      expect(Math.abs(actual[edge] - MY_ACCOUNTS[edge]), `My accounts ${edge}`).toBeLessThanOrEqual(
        AD13_TOLERANCE_PX,
      );
    }
    expect(actual.h).toBeGreaterThanOrEqual(MY_ACCOUNTS.h - AD13_TOLERANCE_PX);
    await expectColor(region, 'background-color', SURFACE);
    await expectColor(region, 'border-top-color', BORDER);
    await expectRadius(region, CARD_RADIUS_PX);
  });
});

test.describe('AC-UI-05 the tablet layout, 768 to 1279 px (DEC-28)', () => {
  for (const width of [768, 1024, 1279]) {
    test(`AC-UI-05 at ${String(width)} px Work Queue spans the width, the other three cards share the next row, and My accounts follows`, async ({
      page,
    }) => {
      await openDashboard(page, width);
      const work = await box(card(page, 'Work Queue'));
      const goals = await box(card(page, 'Portfolio goals'));
      const quick = await box(card(page, 'Quick actions'));
      const market = await box(card(page, 'Market intelligence'));
      const accounts = await box(card(page, 'My accounts'));

      // Work Queue first, on the full width of the content.
      expect(work.w).toBeGreaterThan(width * 0.85);
      expect(goals.y).toBeGreaterThanOrEqual(work.y + work.h);
      // Portfolio goals, Quick actions and Market intelligence side by side, in that order.
      expect(Math.abs(quick.y - goals.y)).toBeLessThanOrEqual(2);
      expect(Math.abs(market.y - goals.y)).toBeLessThanOrEqual(2);
      expect(quick.x).toBeGreaterThanOrEqual(goals.x + goals.w);
      expect(market.x).toBeGreaterThanOrEqual(quick.x + quick.w);
      // Nothing sticks out of the viewport, and My accounts comes after them.
      expect(market.x + market.w).toBeLessThanOrEqual(width);
      expect(accounts.y).toBeGreaterThanOrEqual(goals.y + Math.max(goals.h, quick.h, market.h));
    });
  }

  test('AC-UI-05 AC-UI-03 at 768 px the wide tables scroll inside their cards and the page does not scroll sideways', async ({
    page,
  }) => {
    await openDashboard(page, 768);

    const scrolls = (name: string): Promise<boolean> =>
      card(page, name).evaluate((section) =>
        [...section.querySelectorAll('*')].some((el) => {
          const overflowX = getComputedStyle(el).overflowX;
          return (
            (overflowX === 'auto' || overflowX === 'scroll') && el.scrollWidth > el.clientWidth
          );
        }),
      );
    const scrolling = [
      { name: 'Work Queue', scrolls: await scrolls('Work Queue') },
      { name: 'My accounts', scrolls: await scrolls('My accounts') },
    ];
    expect(scrolling).toEqual([
      { name: 'Work Queue', scrolls: true },
      { name: 'My accounts', scrolls: true },
    ]);
    const docSize = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(docSize.scrollWidth).toBeLessThanOrEqual(docSize.clientWidth);
  });

  test('AC-UI-05 at 1280 px the top cards follow the design again: Work Queue, Portfolio goals and a column of Quick actions over Market intelligence', async ({
    page,
  }) => {
    await openDashboard(page, 1280);
    const work = await box(card(page, 'Work Queue'));
    const goals = await box(card(page, 'Portfolio goals'));
    const quick = await box(card(page, 'Quick actions'));
    const market = await box(card(page, 'Market intelligence'));

    expect(Math.abs(goals.y - work.y)).toBeLessThanOrEqual(2);
    expect(goals.x).toBeGreaterThanOrEqual(work.x + work.w);
    expect(quick.x).toBeGreaterThanOrEqual(goals.x + goals.w);
    expect(Math.abs(market.x - quick.x)).toBeLessThanOrEqual(2);
    expect(market.y).toBeGreaterThanOrEqual(quick.y + quick.h);
  });
});

test.describe('AC-A11Y-02 keyboard', () => {
  test('AC-A11Y-02 Tab walks the whole Dashboard in visual order, header to paginator, stopping on every focusable element with a visible focus ring', async ({
    page,
  }) => {
    await openDashboard(page);
    // The parts in visual order. Market intelligence has no stop: its items aren't interactive.
    const order = ['header', 'nav', 'Work Queue', 'Quick actions', 'My accounts'];
    /** The slack, in px, for controls of one row that don't share a centre line (a name link and its actions button). */
    const ROW_SLACK_PX = 20;

    // The nav's scroll arrows fade out while the row is measured: wait until they are gone (at 1920 px
    // every tab fits), so the count below doesn't include a button that is leaving.
    await expect(page.getByRole('button', { name: 'Scroll tabs left' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Scroll tabs right' })).toHaveCount(0);
    // The page's focusable elements outside the Work Queue rows, kept in the page so each stop can be
    // matched to one. The rows are a virtual list: they come and go as focus scrolls it, so they are
    // counted apart, below.
    const focusable = await page.evaluate(() => {
      const list = [
        ...document.querySelectorAll('a[href], button, input, select, textarea, [tabindex]'),
      ].filter(
        (el) =>
          el.getAttribute('tabindex') !== '-1' &&
          !(el as HTMLButtonElement).disabled &&
          el.getClientRects().length > 0 &&
          !el.closest('[aria-hidden="true"], [inert], app-work-queue-table'),
      );
      (window as unknown as { focusableAtStart: Element[] }).focusableAtStart = list;
      return list.length;
    });

    const stops: {
      part: string;
      label: string;
      ring: string;
      frame: string;
      centreY: number;
      index: number;
      inRows: boolean;
      scroller: boolean;
    }[] = [];
    let leftThePage = false;
    for (let step = 0; step < focusable + 100; step += 1) {
      // Let the page settle before each key: the Work Queue's virtual list renders the rows below
      // the one in view on the next frames, as it does for a person who tabs at human speed.
      await page.evaluate(
        () =>
          new Promise<void>((done) => {
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                done();
              });
            });
          }),
      );
      await page.keyboard.press('Tab');
      const stop = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        const inCard = el
          .closest('section[aria-labelledby]')
          ?.querySelector('h2')
          ?.textContent.trim();
        let part = inCard ?? '';
        if (!part && el.closest('header')) part = 'header';
        if (!part && el.closest('nav')) part = 'nav';
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        const known = (window as unknown as { focusableAtStart: Element[] }).focusableAtStart;
        return {
          // Where the element sits in the page's focusable elements (-1: it isn't one, or it is in the Work Queue rows), and whether
          // it is a scroll container, which Chromium puts in the Tab order when nothing in it is.
          index: known.indexOf(el),
          inRows: el.closest('app-work-queue-table') !== null,
          scroller:
            ['auto', 'scroll'].some((v) => [style.overflowX, style.overflowY].includes(v)) &&
            (el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth),
          part: part || 'other',
          label: el.getAttribute('aria-label') ?? el.textContent.trim().slice(0, 40),
          ring: `${style.outlineStyle} ${style.outlineWidth}`,
          // Measured inside the nearest vertical scroll container (the frame), so a table that
          // scrolls its rows to the focus doesn't read as a stop jumping up.
          ...(() => {
            let box: HTMLElement | null = el.parentElement;
            while (
              box &&
              !(
                ['auto', 'scroll'].includes(getComputedStyle(box).overflowY) &&
                box.scrollHeight > box.clientHeight
              )
            ) {
              box = box.parentElement;
            }
            const top = box ? box.getBoundingClientRect().y - box.scrollTop : -window.scrollY;
            return {
              frame: box ? `${box.tagName}.${box.className}` : 'page',
              centreY: rect.y + rect.height / 2 - top,
            };
          })(),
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
    // Every focusable element is visited once, in document order (which is the visual order the
    // checks below confirm), and any other stop is a Work Queue row control or a scroll container.
    const visited = stops.filter((s) => s.index >= 0).map((s) => s.index);
    expect(visited).toEqual(Array.from({ length: focusable }, (_, i) => i));
    expect(
      stops.filter((s) => s.index < 0 && !s.inRows && !s.scroller).map((s) => s.label),
      'stops that are neither focusable elements, row controls nor scroll containers',
    ).toEqual([]);
    // The Work Queue rows: the tab's count N is the number of rows, and each has an actions button.
    const rowCount = Number(
      /\((\d+)\)$/.exec(stops.find((s) => s.part === 'Work Queue')?.label ?? '')?.[1],
    );
    const rowButtons = stops.filter((s) => s.inRows && s.label.startsWith('Actions for'));
    expect(rowButtons).toHaveLength(rowCount);
    expect(new Set(rowButtons.map((s) => s.label)).size).toBe(rowCount);
    // The last stop is the My accounts paginator's Next button.
    expect(stops.at(-1)).toMatchObject({ part: 'My accounts', label: 'Next' });
    // Every stop sits in a known part, and the parts come in visual order.
    expect(stops.filter((s) => !order.includes(s.part)).map((s) => s.label)).toEqual([]);
    const indexes = stops.map((s) => order.indexOf(s.part));
    expect(indexes).toEqual([...indexes].sort((a, b) => a - b));
    expect(new Set(stops.map((s) => s.part))).toEqual(new Set(order));
    // Inside a part, no stop sits above the one before it (when both are measured in the same
    // frame): the toolbar before the rows, the rows top to bottom.
    stops.forEach((stop, i) => {
      const before = stops[i - 1];
      if (before?.part !== stop.part || before.frame !== stop.frame) return;
      expect(
        stop.centreY,
        `${stop.part}: "${stop.label}" after "${before.label}"`,
      ).toBeGreaterThanOrEqual(before.centreY - ROW_SLACK_PX);
    });
    // The global focus ring: a solid 2 px outline.
    expect(stops.filter((s) => s.ring !== 'solid 2px').map((s) => s.label)).toEqual([]);
  });

  test('AC-A11Y-02 AC-UI-03 the Dashboard passes the page checks', async ({ page }) => {
    await checkPage(page, '/dashboard', { ready: card(page, 'Quick actions') });
  });
});
