// The skeleton check (DEC-75, AD-40): every loading section shows a skeleton whose
// blocks differ in colour from their card.

import { type Page } from '@playwright/test';

/** The loading sections of the Dashboard (DEC-75), as their `data-loading-section` markers name them. */
export const DASHBOARD_SECTIONS: readonly string[] = [
  'work-queue',
  'portfolio-goals',
  'market-intelligence',
  'my-accounts',
];

/** The loading sections of the Account page (DEC-75). */
export const ACCOUNT_SECTIONS: readonly string[] = [
  'needs-attention',
  'exposure-distribution',
  'policy-cards',
  'winnability-summary',
  'winnability-factors',
  'recommendations',
  'communication',
  'policies-table',
];

/** How long a section's skeleton has to show up. */
export const SKELETON_TIMEOUT_MS = 10_000;

/**
 * Waits for the skeleton of each named loading section and fails, naming the section, when it
 * never shows or when one of its blocks is coloured like its card.
 */
export async function checkSkeletons(
  page: Page,
  names: readonly string[],
  timeoutMs = SKELETON_TIMEOUT_MS,
): Promise<void> {
  for (const name of names) {
    const skeleton = page.locator(`[data-loading-section="${name}"] [data-skeleton]`).first();
    try {
      await skeleton.waitFor({ state: 'visible', timeout: timeoutMs });
    } catch {
      throw new Error(
        `Loading section "${name}" never showed a skeleton within ${String(timeoutMs)} ms`,
      );
    }
    const sameColour = await skeleton
      .evaluate(cardColourOfSameBlock, undefined, { timeout: timeoutMs })
      .catch(() => {
        throw new Error(`Loading section "${name}": its skeleton went away before it was checked`);
      });
    if (sameColour !== null) {
      throw new Error(
        `Loading section "${name}": a skeleton block is coloured like its card (${sameColour})`,
      );
    }
  }
}

/** Runs in the page: the card's background colour when a block has the same, else `null`. */
function cardColourOfSameBlock(card: Element): string | null {
  const cardColour = getComputedStyle(card).backgroundColor;
  const same = [...card.querySelectorAll('[data-skeleton-block]')].some(
    (block) => getComputedStyle(block).backgroundColor === cardColour,
  );
  return same ? cardColour : null;
}
