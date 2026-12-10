// T-56: every loading section of the Dashboard shows a skeleton while its data is on the way
// (AC-TEST-10, DEC-75, AD-40).

import { expect, test } from '@playwright/test';

import { checkSkeletons, DASHBOARD_SECTIONS } from './support/skeleton-check';
import { slowApi } from './support/slow-api';

test.describe('Dashboard skeletons', () => {
  test('AC-TEST-10 AC-DATA-11 every Dashboard loading section shows a skeleton while the API is slow, then its content', async ({
    page,
  }) => {
    await slowApi(page);

    await page.goto('/dashboard');
    await checkSkeletons(page, DASHBOARD_SECTIONS);

    await expect(page.getByRole('table', { name: 'Work Queue items' })).toBeVisible();
    await expect(page.getByRole('table', { name: 'My accounts list' })).toBeVisible();
    await expect(page.locator('[data-skeleton]')).toHaveCount(0);
  });
});
