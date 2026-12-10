// Page checks every page Ticket calls from its own e2e spec: an axe scan, a check that the
// page doesn't scroll horizontally at the widths it names, and a check that each badge's icon
// is centred in it, and a check that each text and icon stays inside its card.

import AxeBuilder from '@axe-core/playwright';
import { type Locator, type Page } from '@playwright/test';

import { type CardItem, collectCardItemsSource, findOverflows } from './card-check';

export { checkSections } from './section-check';

/** The viewport widths at which no page may scroll horizontally. */
export const CHECKED_WIDTHS = [1920, 1280, 1024, 768] as const;

const VIEWPORT_HEIGHT = 1080;

/** The widths at which a badge's icon must be centred (DEC-61). */
const BADGE_WIDTHS = [1920, 1280, 768] as const;

/** The icon centre may be this far from the badge centre. */
const BADGE_TOLERANCE_PX = 1;

/** The widths at which text and icons must stay inside their card (DEC-52). */
const CARD_WIDTHS = [1920, 1280, 768] as const;

/** How long to wait for the icons of the marked badges, which load after the page renders. */
const BADGE_ICON_TIMEOUT_MS = 5000;

/** How long a deferred section may take to render once it is scrolled into view. */
const PLACEHOLDER_TIMEOUT_MS = 10_000;

/** Impacts that fail the scan; minor and moderate findings are left to review. */
const FAILING_IMPACTS = new Set(['serious', 'critical']);

/**
 * Opens `path`, fails on a serious or critical axe violation, then
 * fails when the page scrolls horizontally at any of CHECKED_WIDTHS, then
 * fails when a marked badge's icon is off its centre (see `checkBadges`), then
 * fails when a text or icon extends past its marked card (see `checkCards`).
 *
 * `options.ready` is the element that shows the page has rendered (default: its first h1);
 * the scan starts once it is visible. `options.noCards` is for a page that has no card (a Coming
 * soon page): without it, a page with no marked card fails (AD-28).
 *
 * `color-contrast` is off (DEC-34: the designs' own colours are kept) and
 * `label-content-name-mismatch` is on: an accessible name contains the visible text.
 */
export async function checkPage(
  page: Page,
  path: string,
  options: { ready?: Locator; noCards?: boolean } = {},
): Promise<void> {
  await page.goto(path);
  // Every page has one h1; a page whose data loads later passes its own `ready`.
  await (options.ready ?? page.locator('h1').first()).waitFor();
  await scanForViolations(page, path);
  await checkNoHorizontalScroll(page, path);
  await checkBadges(page, path);
  if (!options.noCards) await checkCards(page, path);
}

/**
 * Fails when the icon of a badge (an element marked `data-check="badge"`, AD-28) has its centre
 * more than 1 px from the badge's centre, at each of BADGE_WIDTHS.
 * A page with no marked badge passes.
 */
export async function checkBadges(page: Page, path: string): Promise<void> {
  await revealDeferredSections(page);
  await page
    .waitForFunction(
      () =>
        [...document.querySelectorAll('[data-check="badge"]')].every((b) => b.querySelector('svg')),
      undefined,
      { timeout: BADGE_ICON_TIMEOUT_MS },
    )
    // A badge that never gets its icon is reported below, by name.
    .catch(() => undefined);
  for (const width of BADGE_WIDTHS) {
    await page.setViewportSize({ width, height: VIEWPORT_HEIGHT });
    const offenders = await page.evaluate(measureBadges, BADGE_TOLERANCE_PX);
    if (offenders.length > 0) {
      throw new Error(
        `${path} has badges whose icon is off centre at ${String(width)} px:\n  ${offenders.join('\n  ')}`,
      );
    }
  }
}

/**
 * Fails when the visible part of a text or an icon inside a card (an element marked
 * `data-check="card"`, AD-28) extends past the card's border box, at each of CARD_WIDTHS (DEC-52).
 * Also fails when the page has no marked card.
 */
export async function checkCards(page: Page, path: string): Promise<void> {
  await revealDeferredSections(page);
  if ((await page.locator('[data-check="card"]').count()) === 0) {
    throw new Error(`${path} has no marked card (data-check="card")`);
  }
  for (const width of CARD_WIDTHS) {
    await page.setViewportSize({ width, height: VIEWPORT_HEIGHT });
    const items = await page.evaluate<CardItem[]>(collectCardItemsSource());
    const offenders = findOverflows(items);
    if (offenders.length > 0) {
      throw new Error(
        `${path} has text or icons outside their card at ${String(width)} px:\n  ${offenders.join('\n  ')}`,
      );
    }
  }
}

/**
 * Scrolls each `@defer` placeholder (`data-placeholder`) into view, so its section renders and
 * loads its data, then waits for the network to settle.
 */
export async function revealDeferredSections(page: Page): Promise<void> {
  const placeholders = page.locator('[data-placeholder]');
  for (let left = await placeholders.count(); left > 0; left = await placeholders.count()) {
    const name = (await placeholders.first().getAttribute('data-placeholder')) ?? 'unnamed';
    await placeholders.first().scrollIntoViewIfNeeded();
    // The count drops when a section renders in its placeholder's place.
    await page
      .waitForFunction(
        (before) => document.querySelectorAll('[data-placeholder]').length < before,
        left,
        { timeout: PLACEHOLDER_TIMEOUT_MS },
      )
      .catch(() => {
        throw new Error(`the deferred section "${name}" did not render once scrolled into view`);
      });
  }
  // The sections load their data once they render; no marker says when they are done.
  await page.waitForLoadState('networkidle');
}

/** Runs in the page: one line per marked badge whose icon is missing or off its centre. */
function measureBadges(tolerance: number): string[] {
  const offenders: string[] = [];
  for (const badge of document.querySelectorAll('[data-check="badge"]')) {
    const name = `badge <${badge.tagName.toLowerCase()} class="${badge.getAttribute('class') ?? ''}">`;
    const icon = badge.querySelector('svg');
    if (!icon) {
      offenders.push(`${name} holds no icon`);
      continue;
    }
    const box = badge.getBoundingClientRect();
    const iconBox = icon.getBoundingClientRect();
    const dx = iconBox.left + iconBox.width / 2 - (box.left + box.width / 2);
    const dy = iconBox.top + iconBox.height / 2 - (box.top + box.height / 2);
    if (Math.hypot(dx, dy) > tolerance) {
      offenders.push(
        `${name}: icon centre is ${dx.toFixed(1)} px across, ${dy.toFixed(1)} px down`,
      );
    }
  }
  return offenders;
}

async function scanForViolations(page: Page, path: string): Promise<void> {
  const results = await new AxeBuilder({ page })
    .options({
      rules: {
        'color-contrast': { enabled: false },
        'label-content-name-mismatch': { enabled: true },
      },
    })
    .analyze();
  const failing = results.violations.filter((v) => FAILING_IMPACTS.has(v.impact ?? ''));
  if (failing.length > 0) {
    const lines = failing.map(
      (v) =>
        `${v.id} (${v.impact ?? 'unknown'}): ${v.help}\n` +
        v.nodes.map((n) => `    ${n.target.join(' ')}`).join('\n'),
    );
    throw new Error(`axe found serious or critical violations on ${path}:\n${lines.join('\n')}`);
  }
}

async function checkNoHorizontalScroll(page: Page, path: string): Promise<void> {
  for (const width of CHECKED_WIDTHS) {
    await page.setViewportSize({ width, height: VIEWPORT_HEIGHT });
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    if (scrollWidth > clientWidth) {
      throw new Error(
        `${path} scrolls horizontally at ${String(width)} px: scrollWidth ${String(scrollWidth)} > clientWidth ${String(clientWidth)}`,
      );
    }
  }
}
