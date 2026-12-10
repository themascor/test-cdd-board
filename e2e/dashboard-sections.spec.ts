// T-49: the Dashboard's sections grow with their content and never overlap (AC-UI-16, AC-TEST-08).

import { expect, test } from '@playwright/test';

import { checkSections } from './support/page-checks';
import { stretchApi } from './support/stretch-api';

/** The sections of AC-ARCH-08 that the Dashboard marks (AD-36). */
const SECTIONS = [
  'portfolio-goals',
  'work-queue',
  'my-accounts',
  'quick-actions',
  'market-intelligence',
];

test.describe('Dashboard sections', () => {
  test('AC-UI-16 marks the five sections of the Dashboard (AD-36)', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByRole('region', { name: 'Quick actions' })).toBeVisible();

    const names = await page
      .locator('[data-check="section"]')
      .evaluateAll((els) => els.map((el) => el.getAttribute('data-section')));
    expect([...names].sort()).toEqual([...SECTIONS].sort());
  });

  test('AC-UI-16 no section overlaps another with the seed, from 768 to 2560 px', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    await expect(page.getByRole('region', { name: 'Quick actions' })).toBeVisible();
    await expect(page.getByRole('table', { name: 'My accounts' })).toBeVisible();

    await checkSections(page, '/dashboard');
  });

  test('AC-TEST-08 no section overlaps another with long text and three times the rows, with My accounts paging by default', async ({
    page,
  }) => {
    await stretchApi(page);
    await page.goto('/dashboard');
    await expect(page.getByRole('region', { name: 'Quick actions' })).toBeVisible();
    await expect(page.getByRole('table', { name: 'My accounts' })).toBeVisible();

    await checkSections(page, '/dashboard');
  });
});
