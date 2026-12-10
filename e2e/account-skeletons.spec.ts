// T-57: every loading section of the Account page shows a skeleton whose blocks differ in colour
// from its card, with the API slowed (AC-TEST-10, DEC-75, AD-40).
//
// Maritime Logistics Corp is account 3 of the Mock API's seed. The page's sections that the
// resolver loaded show no skeleton; Needs Attention, Exposure Distribution and the Policies cards
// load after the page shows, and the three tall sections load when they near the viewport.

import { expect, test } from '@playwright/test';

import { ACCOUNT_SECTIONS, checkSkeletons } from './support/skeleton-check';
import { slowApi } from './support/slow-api';

const ACCOUNT_PATH = '/accounts/3';

/** The loading sections of the page's first screens, which fetch as soon as the page activates. */
const FIRST_SECTIONS = ['needs-attention', 'exposure-distribution', 'policy-cards'];

/** The deferred sections whose placeholders carry their markers (DEC-76). */
const PLACEHOLDER_SECTIONS = ['communication', 'policies-table'];

/** The deferred slots in page order, each with the loading sections it holds. */
const DEFERRED: readonly { slot: string; sections: readonly string[] }[] = [
  {
    slot: 'account-details',
    sections: ['winnability-summary', 'winnability-factors', 'recommendations'],
  },
  { slot: 'communication', sections: ['communication'] },
  { slot: 'policies-table', sections: ['policies-table'] },
];

test.describe('Account page skeletons', () => {
  test('AC-TEST-10 every loading section of the Account page shows a skeleton while its data loads', async ({
    page,
  }) => {
    await slowApi(page);
    await page.goto(ACCOUNT_PATH);

    await checkSkeletons(page, FIRST_SECTIONS);
    // Below the fold, the placeholders of the Communication and the Policies table still hold their
    // skeletons and carry those sections' markers: this is the code loading (DEC-76).
    await checkSkeletons(page, PLACEHOLDER_SECTIONS);

    for (const { slot, sections } of DEFERRED) {
      // The placeholder is replaced by its section as it nears the viewport, so the scroll retries.
      await expect(async () => {
        await page
          .locator(`[data-placeholder="${slot}"], [data-slot="${slot}"]`)
          .scrollIntoViewIfNeeded({ timeout: 1000 });
      }).toPass();
      // Once its code has arrived, the slot's sections fetch their data: that is what is checked.
      await expect(page.locator(`[data-slot="${slot}"]`)).toBeAttached();
      await checkSkeletons(page, sections);
    }
  });

  test('AC-TEST-10 the names the check looks for are the Account page loading sections of DEC-75', () => {
    expect([...FIRST_SECTIONS, ...DEFERRED.flatMap(({ sections }) => sections)].sort()).toEqual(
      [...ACCOUNT_SECTIONS].sort(),
    );
  });

  test('AC-PERF-06 a deferred section shows the skeleton at its design height before its code arrives', async ({
    page,
  }) => {
    await slowApi(page);
    await page.goto(ACCOUNT_PATH);
    await expect(page.locator('[data-placeholder="communication"] [data-skeleton]')).toBeAttached();

    const height = await page
      .locator('[data-placeholder="communication"] [data-skeleton]')
      .evaluate((el) => el.getBoundingClientRect().height);
    expect(height).toBe(818);
    await expect(page.locator('[data-placeholder="communication"]')).toHaveCSS('height', '818px');
  });
});
