import { expect, test, type Page } from '@playwright/test';

import { deployNewVersion, waitForAppFrameCached } from './support';

const PROMPT_TEXT = 'A new version is available';
const NEW_VERSION_MARKER = 'new version';

const prompt = (page: Page) => page.getByRole('status').filter({ hasText: PROMPT_TEXT });

/** Whether the page's own document carries the marker `deployNewVersion` appended to index.html. */
function documentHasNewVersion(page: Page): Promise<boolean> {
  return page.evaluate((marker) => {
    const comments = document.createTreeWalker(document, NodeFilter.SHOW_COMMENT);
    while (comments.nextNode()) {
      if (comments.currentNode.nodeValue?.includes(marker)) return true;
    }
    return false;
  }, NEW_VERSION_MARKER);
}

/** Installs the worker on the first version, deploys a second, and reloads so the worker checks. */
async function deployAndCheck(page: Page) {
  await page.goto('/dashboard');
  await waitForAppFrameCached(page);
  expect(await documentHasNewVersion(page)).toBe(false);
  const restore = await deployNewVersion();
  // The worker checks for a new version when the page navigates, then downloads it.
  await page.reload();
  return restore;
}

test.describe('the new-version prompt in the production build', () => {
  test('AC-PWA-12 a deployed version shows the prompt, and Reload serves the page from the new version', async ({
    page,
  }) => {
    const restore = await deployAndCheck(page);
    try {
      await expect(prompt(page)).toBeVisible({ timeout: 30_000 });
      // The worker still serves the first version until the person reloads onto the new one.
      expect(await documentHasNewVersion(page)).toBe(false);

      await prompt(page).getByRole('button', { name: 'Reload' }).click();

      // The page navigates while the poll runs: a read that lands mid-navigation counts as "not yet".
      await expect
        .poll(() => documentHasNewVersion(page).catch(() => false), { timeout: 30_000 })
        .toBe(true);
      await expect(page.locator('h1').first()).toBeVisible();
      await expect(prompt(page)).toHaveCount(0);
    } finally {
      await restore();
    }
  });

  test('AC-PWA-12 the prompt does not dismiss itself, and its Dismiss button hides it', async ({
    page,
  }) => {
    const restore = await deployAndCheck(page);
    try {
      await expect(prompt(page)).toBeVisible({ timeout: 30_000 });
      // Longer than a toast's 5 s (AC-UI-08).
      await page.waitForTimeout(6000);
      await expect(prompt(page)).toBeVisible();

      await prompt(page).getByRole('button', { name: 'Dismiss' }).click();

      await expect(prompt(page)).toHaveCount(0);
    } finally {
      await restore();
    }
  });
});
