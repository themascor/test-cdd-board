// Page checks every page Ticket calls from its own e2e spec: an axe scan and a check that the
// page doesn't scroll horizontally at the widths of AC-UI-03.

import AxeBuilder from '@axe-core/playwright';
import { type Locator, type Page } from '@playwright/test';

/** The viewport widths at which no page may scroll horizontally (AC-UI-03). */
export const CHECKED_WIDTHS = [1920, 1280, 1024, 768] as const;

const VIEWPORT_HEIGHT = 1080;

/** Impacts that fail the scan; minor and moderate findings are left to review. */
const FAILING_IMPACTS = new Set(['serious', 'critical']);

/**
 * Opens `path`, fails on a serious or critical axe violation (AC-A11Y-10, AC-A11Y-11), then
 * fails when the page scrolls horizontally at any of CHECKED_WIDTHS (AC-UI-03).
 *
 * `options.ready` is the element that shows the page has rendered (default: its first h1);
 * the scan starts once it is visible.
 *
 * `color-contrast` is off (DEC-34: the designs' own colours are kept) and
 * `label-content-name-mismatch` is on (AC-A11Y-11: an accessible name contains the visible text).
 */
export async function checkPage(
  page: Page,
  path: string,
  options: { ready?: Locator } = {},
): Promise<void> {
  await page.goto(path);
  // Every page has one h1 (AC-A11Y-01); a page whose data loads later passes its own `ready`.
  await (options.ready ?? page.locator('h1').first()).waitFor();
  await scanForViolations(page, path);
  await checkNoHorizontalScroll(page, path);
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
