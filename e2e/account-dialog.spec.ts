// The account dialog and the role check of its routes (AC-MANAGE-02, AC-MANAGE-03, AC-MANAGE-04,
// AC-TEST-04). Each test that edits an account creates the one it opens and removes it at the
// end, so the seeded data other tests read never changes (AD-25).

import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

import type { Account, AccountInput } from '@api/index';

import { checkPage } from './support/page-checks';

const ROLE_KEY = 'cdd-board.role';
const NEW_PATH = '/dashboard/accounts/new';
const ONLY_UNDERWRITERS = 'Only underwriters can edit accounts';

/** Sets the role before the app starts, as the avatar menu would have left it. */
async function asRole(page: Page, role: 'underwriter' | 'viewer'): Promise<void> {
  await page.addInitScript(
    ([key, value]) => {
      localStorage.setItem(key, value);
    },
    [ROLE_KEY, role] as const,
  );
}

/** The day after tomorrow as YYYY-MM-DD: the renewal date of a new account may not be in the past. */
function renewalDate(): string {
  const date = new Date();
  date.setDate(date.getDate() + 2);
  return [
    String(date.getFullYear()),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

/** An account number no seeded account and no other e2e test has. */
function accountNumber(): string {
  return String(87000 + Math.floor(Math.random() * 5000));
}

async function createAccount(request: APIRequestContext, name: string): Promise<Account> {
  const input: AccountInput = {
    name,
    segment: 'Mid-Market',
    status: 'Active',
    line: 'Property',
    broker: 'Aon Risk',
    renewalDate: renewalDate(),
    premium: 500000,
    ratedPremium: null,
    lossRatio: null,
    appetite: 'Medium',
    triage: 100,
    winnability: 'Medium',
    address: { line1: '1 Test Street', line2: 'Testville, TS 00001' },
    accountNumber: accountNumber(),
    underwriter: 'Kate Johnson',
    stage: 'Submitted',
  };
  const res = await request.post('/api/accounts', { data: input });
  expect(res.status(), 'POST /api/accounts').toBe(201);
  return (await res.json()) as Account;
}

async function removeAccount(request: APIRequestContext, account: Account): Promise<void> {
  const res = await request.delete(`/api/accounts/${String(account.id)}`);
  expect([200, 404], 'DELETE /api/accounts/:id').toContain(res.status());
}

test.describe('the account dialog', () => {
  const NAME = 'Dialog Holdings';
  let account: Account;

  test.beforeEach(async ({ request }) => {
    account = await createAccount(request, NAME);
  });

  test.afterEach(async ({ request }) => {
    await removeAccount(request, account);
  });

  test('AC-A11Y-10 AC-MANAGE-02 /dashboard/accounts/new with the dialog open has no serious axe violation', async ({
    page,
  }) => {
    await checkPage(page, NEW_PATH, {
      ready: page.getByRole('dialog', { name: 'New account' }),
    });
  });

  test('AC-A11Y-10 AC-MANAGE-04 the edit route with the dialog open has no serious axe violation', async ({
    page,
  }) => {
    await checkPage(page, `/dashboard/accounts/${String(account.id)}/edit`, {
      ready: page.getByRole('dialog', { name: 'Edit account' }),
    });
  });

  test('AC-MANAGE-02 "+ New" opens the "New account" dialog over the Dashboard, keeping the query params', async ({
    page,
  }) => {
    await page.goto('/dashboard?q=Dialog&page=1');
    await expect(page.getByRole('link', { name: NAME })).toBeVisible();

    await page.getByRole('button', { name: '+ New' }).click();

    const dialog = page.getByRole('dialog', { name: 'New account' });
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(/\/dashboard\/accounts\/new\?q=Dialog/);
    await expect(dialog.getByLabel('Account name')).toBeVisible();
    // The Dashboard stays on screen behind the dialog.
    await expect(page.locator('app-my-accounts')).toBeVisible();
  });

  test('AC-MANAGE-02 a row menu "Edit" opens the "Edit account" dialog with that account in the form', async ({
    page,
  }) => {
    await page.goto('/dashboard?q=Dialog');
    await page.getByRole('button', { name: `Actions for ${NAME}` }).click();

    await page.getByRole('menuitem', { name: 'Edit' }).click();

    const dialog = page.getByRole('dialog', { name: 'Edit account' });
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(
      new RegExp(`/dashboard/accounts/${String(account.id)}/edit\\?q=Dialog`),
    );
    await expect(dialog.getByLabel('Account name')).toHaveValue(NAME);
    await expect(dialog.getByLabel('Account number')).toHaveValue(account.accountNumber);
    await expect(dialog.getByLabel('Premium', { exact: true })).toHaveValue('500000');
  });

  test('AC-MANAGE-02 the focus stays inside the dialog when Tab is pressed past its last control', async ({
    page,
  }) => {
    await page.goto(NEW_PATH);
    const dialog = page.getByRole('dialog', { name: 'New account' });
    await expect(dialog).toBeVisible();

    for (let press = 0; press < 40; press += 1) {
      await page.keyboard.press('Tab');
      expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
    }
  });

  test('AC-MANAGE-02 Cancel closes the dialog and returns to /dashboard with the query params unchanged', async ({
    page,
  }) => {
    await page.goto('/dashboard?q=Dialog');
    await page.getByRole('button', { name: '+ New' }).click();
    const dialog = page.getByRole('dialog', { name: 'New account' });

    await dialog.getByRole('button', { name: 'Cancel' }).click();

    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/\/dashboard\?q=Dialog$/);
  });

  test('AC-MANAGE-02 Escape closes the dialog, returns to /dashboard and gives the focus back to "+ New"', async ({
    page,
  }) => {
    await page.goto('/dashboard?q=Dialog');
    await page.getByRole('button', { name: '+ New' }).click();
    const dialog = page.getByRole('dialog', { name: 'New account' });
    await expect(dialog).toBeVisible();

    await page.keyboard.press('Escape');

    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/\/dashboard\?q=Dialog$/);
    await expect(page.getByRole('button', { name: '+ New' })).toBeFocused();
  });

  test('AC-MANAGE-02 a click on the backdrop closes the dialog and returns to /dashboard', async ({
    page,
  }) => {
    await page.goto('/dashboard?q=Dialog');
    await page.getByRole('button', { name: '+ New' }).click();
    const dialog = page.getByRole('dialog', { name: 'New account' });
    await expect(dialog).toBeVisible();

    await page.mouse.click(5, 5);

    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/\/dashboard\?q=Dialog$/);
  });

  test('AC-MANAGE-02 Back after closing the dialog leaves the Dashboard instead of reopening it', async ({
    page,
  }) => {
    await page.goto('/accounts/3');
    await page.goto('/dashboard');
    await page.getByRole('button', { name: '+ New' }).click();
    await page
      .getByRole('dialog', { name: 'New account' })
      .getByRole('button', { name: 'Cancel' })
      .click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.goBack();

    await expect(page).toHaveURL(/\/accounts\/3$/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('AC-MANAGE-02 closing a dialog opened by URL leaves the Dashboard at /dashboard', async ({
    page,
  }) => {
    await page.goto(NEW_PATH);
    const dialog = page.getByRole('dialog', { name: 'New account' });
    await expect(dialog).toBeVisible();

    await dialog.getByRole('button', { name: 'Cancel' }).click();

    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test('AC-MANAGE-04 an account that does not exist is sent to /dashboard with the toast "Account not found"', async ({
    page,
  }) => {
    await page.goto('/dashboard/accounts/999999/edit');

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.locator('app-toast', { hasText: 'Account not found' })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});

test.describe('a viewer', () => {
  test('AC-TEST-04 AC-MANAGE-01 sees no "+ New" and no "Edit" or "Delete" in a row menu', async ({
    page,
  }) => {
    await asRole(page, 'viewer');
    await page.goto('/dashboard');
    const actions = page
      .getByRole('table', { name: 'My accounts list' })
      .getByRole('button', { name: /^Actions for / })
      .first();
    await expect(actions).toBeVisible();

    await actions.click();

    await expect(page.getByRole('button', { name: '+ New' })).toHaveCount(0);
    await expect(page.getByRole('menuitem', { name: 'Edit' })).toHaveCount(0);
    await expect(page.getByRole('menuitem', { name: 'Delete' })).toHaveCount(0);
  });

  test('AC-TEST-04 AC-MANAGE-03 opening /dashboard/accounts/new by URL lands on /dashboard with the toast "Only underwriters can edit accounts"', async ({
    page,
  }) => {
    await asRole(page, 'viewer');

    await page.goto(NEW_PATH);

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.locator('app-toast', { hasText: ONLY_UNDERWRITERS })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('AC-MANAGE-03 is sent from the edit account URL to /dashboard with the same toast', async ({
    page,
  }) => {
    await asRole(page, 'viewer');

    await page.goto('/dashboard/accounts/1/edit');

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.locator('app-toast', { hasText: ONLY_UNDERWRITERS })).toBeVisible();
  });
});
