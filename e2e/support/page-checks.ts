// Page checks every page Ticket calls from its own e2e spec: an axe scan and a check that the
// page doesn't scroll horizontally at the widths of AC-UI-03.

import { type Page } from '@playwright/test';

/** The viewport widths at which no page may scroll horizontally (AC-UI-03). */
export const CHECKED_WIDTHS = [1920, 1280, 1024, 768] as const;

/**
 * Opens `path`, fails on a serious or critical axe violation (AC-A11Y-10, AC-A11Y-11), then
 * fails when the page scrolls horizontally at any of CHECKED_WIDTHS (AC-UI-03).
 */
export async function checkPage(_page: Page, _path: string): Promise<void> {
  await Promise.reject(new Error('not implemented'));
}
