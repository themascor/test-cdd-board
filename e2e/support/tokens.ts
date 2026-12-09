// Token assertions for e2e tests, run at the design width (1920).
//
// - Colours and border radii equal the Spec's token table exactly.
// - Container and card bounding boxes are within ±4 px of the design rectangle, in page
//   coordinates (the Spec's Design Region crops use the same coordinates).
// - Copy matches exactly, after the Spec's DEC corrections.
//
// Text metrics are not asserted (the font can't be recovered from outlined glyphs), and
// nothing compares screenshots against design PNGs.
//
// Name each test after the AC it covers: its name starts with the AC's ID.

import { expect, type Locator, type Page } from '@playwright/test';

export const DESIGN_WIDTH = 1920;
export const BOX_TOLERANCE_PX = 4;

/** A rectangle in design coordinates, as the Spec writes a crop: x, y, w, h. */
export interface DesignRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** '#1E2233' → 'rgb(30, 34, 51)'; '#1E223380' → 'rgba(30, 34, 51, 0.5)': the form getComputedStyle reports. */
export function hexToCss(hex: string): string {
  const m = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(hex.trim());
  if (!m?.[1]) throw new Error(`not a hex colour: ${hex}`);
  let digits = m[1];
  if (digits.length <= 4) digits = digits.replace(/./g, '$&$&');
  const channel = (i: number): number => parseInt(digits.slice(i, i + 2), 16);
  const [r, g, b] = [channel(0), channel(2), channel(4)];
  if (digits.length === 6) return `rgb(${String(r)}, ${String(g)}, ${String(b)})`;
  const alpha = Math.round((channel(6) / 255) * 1000) / 1000;
  return `rgba(${String(r)}, ${String(g)}, ${String(b)}, ${String(alpha)})`;
}

/** Fails unless the page is laid out at the design width. */
export function expectDesignViewport(page: Page): void {
  expect(page.viewportSize()?.width, 'token assertions run at the design width').toBe(DESIGN_WIDTH);
}

/**
 * A colour property equals a token exactly. Use a longhand property:
 * 'color', 'background-color', 'border-top-color', 'outline-color', 'fill', 'stroke'.
 */
export async function expectColor(locator: Locator, property: string, hex: string): Promise<void> {
  await expect(locator).toHaveCSS(property, hexToCss(hex));
}

/** All four corner radii equal a token exactly, in px. */
export async function expectRadius(locator: Locator, px: number): Promise<void> {
  for (const corner of ['top-left', 'top-right', 'bottom-right', 'bottom-left']) {
    await expect(locator).toHaveCSS(`border-${corner}-radius`, `${String(px)}px`);
  }
}

/**
 * A CSS value as compared by expectCssVariable: whitespace collapsed (around commas too),
 * quote style ignored, case ignored. The dev server's CSS printer breaks a comma list such
 * as a font stack over several lines and may change its quotes.
 */
export function normalizeCssValue(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\s*,\s*/g, ', ')
    .replace(/'/g, '"')
    .toLowerCase();
}

/** A CSS custom property on :root equals a token (e.g. tokens.css's --font-body), as normalizeCssValue compares. */
export async function expectCssVariable(page: Page, name: string, value: string): Promise<void> {
  const actual = await page.evaluate(
    (n) => getComputedStyle(document.documentElement).getPropertyValue(n),
    name,
  );
  expect(normalizeCssValue(actual), `${name} in tokens.css`).toBe(normalizeCssValue(value));
}

/** The element's page-coordinate box is within ±tolerance px of the design rectangle on every edge. */
export async function expectBox(
  locator: Locator,
  rect: DesignRect,
  tolerance = BOX_TOLERANCE_PX,
): Promise<void> {
  expectDesignViewport(locator.page());
  const box = await locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x + window.scrollX, y: r.y + window.scrollY, w: r.width, h: r.height };
  });
  const off = (a: number, b: number): boolean => Math.abs(a - b) > tolerance;
  const misses = (
    [
      ['x', box.x, rect.x],
      ['y', box.y, rect.y],
      ['w', box.w, rect.w],
      ['h', box.h, rect.h],
    ] as const
  ).filter(([, actual, expected]) => off(actual, expected));
  const show = (r: DesignRect): string =>
    `${String(Math.round(r.x))}, ${String(Math.round(r.y))}, ${String(Math.round(r.w))}, ${String(Math.round(r.h))}`;
  expect(
    misses.map(([edge]) => edge),
    `box ${show(box)} vs design ${show(rect)} (±${String(tolerance)} px)`,
  ).toEqual([]);
}

/** The element's text equals the design copy exactly (whitespace normalised). */
export async function expectCopy(locator: Locator, text: string): Promise<void> {
  await expect(locator).toHaveText(text);
}
