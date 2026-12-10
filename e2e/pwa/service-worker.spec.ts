import { expect, test, type BrowserContext, type Page } from '@playwright/test';

import {
  cachedApiPaths,
  deployNewVersion,
  goOffline,
  goOnline,
  visitAndReveal,
  waitForAppFrameCached,
  waitForServiceWorkerControl,
} from './support';
import { revealDeferredSections } from '../support/page-checks';

// Maritime Logistics Corp is account 3 of the Mock API's seed.
const ACCOUNT_PATH = '/accounts/3';
const ACCOUNT_NAME = 'Maritime Logistics Corp';

const accountsTable = (page: Page) => page.getByRole('table', { name: 'My accounts list' });
const policiesTable = (page: Page) => page.getByRole('table', { name: 'Policies' });
const accountHeading = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name, exact: true });

/** The `ngsw.json` the server answers with right now. */
async function readManifest(page: Page): Promise<{ hashTable: Record<string, string> }> {
  const response = await page.request.get('/ngsw.json');
  return (await response.json()) as { hashTable: Record<string, string> };
}

/** What the two pages show online: the accounts listed and the policy rows of the account. */
interface LoadedData {
  accountNames: string[];
  policyRows: string[];
}

/**
 * Installs the worker with a first load, then visits both pages online, so the worker has the
 * app frame and, because it now controls the pages, their data. Returns what they showed.
 */
async function visitBothPagesOnline(page: Page): Promise<LoadedData> {
  await page.goto('/');
  await waitForAppFrameCached(page);
  await visitAndReveal(page, '/dashboard');
  await expect(accountsTable(page)).toBeVisible();
  const names = await accountsTable(page).getByRole('row').getByRole('link').allTextContents();
  await visitAndReveal(page, ACCOUNT_PATH);
  await expect(accountHeading(page, ACCOUNT_NAME)).toBeVisible();
  await expect(policiesTable(page)).toBeVisible();
  const policyRows = await policiesTable(page).getByRole('row').allTextContents();
  return { accountNames: names, policyRows };
}

async function reloadOffline(page: Page, context: BrowserContext, path: string): Promise<void> {
  await goOffline(context);
  await page.goto(path);
  await page.locator('h1').first().waitFor();
}

test.describe('the production build', () => {
  test('AC-PWA-06 the service worker registers ngsw-worker.js and takes control of the page', async ({
    page,
  }) => {
    await page.goto('/dashboard');

    await waitForServiceWorkerControl(page);

    const script = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      return registration?.active?.scriptURL;
    });
    expect(script).toMatch(/\/ngsw-worker\.js$/);
  });

  test('AC-PWA-07 AC-PWA-08 after one online visit, /dashboard and /accounts/3 reload offline with the app frame and the last loaded data', async ({
    page,
    context,
  }) => {
    const { accountNames, policyRows } = await visitBothPagesOnline(page);
    expect(accountNames.length).toBeGreaterThan(0);
    expect(policyRows.length).toBeGreaterThan(1);

    await reloadOffline(page, context, '/dashboard');
    await revealDeferredSections(page);
    await expect(accountsTable(page).getByRole('row').getByRole('link')).toHaveText(accountNames);
    // Every request was answered from the cache: none ended in an error toast.
    await expect(page.locator('app-toast')).toHaveCount(0);

    await reloadOffline(page, context, ACCOUNT_PATH);
    await revealDeferredSections(page);
    await expect(accountHeading(page, ACCOUNT_NAME)).toBeVisible();
    await expect(policiesTable(page).getByRole('row')).toHaveText(policyRows);
    await expect(page.locator('app-toast')).toHaveCount(0);
    await goOnline(context);
  });

  test('AC-PWA-08 online, an /api GET reaches the network first: a change on the server shows on reload', async ({
    page,
    request,
  }) => {
    await page.goto('/');
    await waitForAppFrameCached(page);
    // The worker controls the page now: this visit puts the account in the `api` data group's cache.
    await visitAndReveal(page, ACCOUNT_PATH);
    await expect
      .poll(async () => (await cachedApiPaths(page)).some((p) => p.startsWith('/api/accounts/3')))
      .toBe(true);
    const renamed = `${ACCOUNT_NAME} (renamed)`;

    await request.patch('/api/accounts/3', { data: { name: renamed } });
    try {
      // A cache-first strategy would answer from the cached copy and show the old name.
      await page.reload();

      await expect(accountHeading(page, renamed)).toBeVisible();
    } finally {
      await request.patch('/api/accounts/3', { data: { name: ACCOUNT_NAME } });
    }
  });
});

test.describe('the new-version helper', () => {
  test('AC-TEST-09 deployNewVersion changes the hash of index.html in ngsw.json, and restoring puts it back', async ({
    page,
  }) => {
    const before = (await readManifest(page)).hashTable['/index.html'];
    expect(before).toBeTruthy();

    const restore = await deployNewVersion();
    const deployed = (await readManifest(page)).hashTable['/index.html'];
    await restore();
    const restored = (await readManifest(page)).hashTable['/index.html'];

    expect(deployed).toBeTruthy();
    expect(deployed).not.toBe(before);
    expect(restored).toBe(before);
  });
});
