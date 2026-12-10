// T-48: no section of the Account page overlaps another (AC-UI-16, AC-TEST-08, AD-32, AD-36).
// Maritime Logistics Corp is account 3 of the Mock API's seed, the account of the design.

import { expect, test, type Page } from '@playwright/test';

import { checkSections } from './support/page-checks';
import { stretchApi } from './support/stretch-api';

const ACCOUNT_PATH = '/accounts/3';

async function openAccount(page: Page): Promise<void> {
  await page.goto(ACCOUNT_PATH);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Maritime Logistics Corp' }),
  ).toBeVisible();
}

test.describe('the Account page sections', () => {
  test('AC-UI-16 no section overlaps another at any checked size, with the seed', async ({
    page,
  }) => {
    await openAccount(page);

    await checkSections(page, ACCOUNT_PATH);
  });

  test('AC-UI-16 AC-TEST-08 no section overlaps another at any checked size, with stretched API responses', async ({
    page,
  }) => {
    await stretchApi(page);
    await openAccount(page);

    await checkSections(page, ACCOUNT_PATH);
  });
});
