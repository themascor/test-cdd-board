import type { Page } from '@playwright/test';

import { revealDeferredSections } from '../../support/page-checks';

/** Opens `path` and scrolls every deferred section into view, so each loads its data. */
export async function visitAndReveal(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.locator('h1').first().waitFor();
  await revealDeferredSections(page);
}
