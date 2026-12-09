// Adding, editing and deleting an account as an underwriter (AC-TEST-03), and how the account
// dialog shows a save the server refuses (AC-MANAGE-09 to AC-MANAGE-11). Each test removes every
// account it made, through the Mock API, so the seeded data other tests read never changes (AD-25).

import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';

import type { Account, AccountInput } from '@api/index';

const ROLE_KEY = 'cdd-board.role';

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
  return String(81000 + Math.floor(Math.random() * 5000));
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

/** Removes every account with this name, whether the test made it through the API or the form. */
async function removeAccountsNamed(request: APIRequestContext, name: string): Promise<void> {
  const res = await request.get(`/api/accounts?q=${encodeURIComponent(name)}`);
  const found = (await res.json()) as Account[];
  for (const account of found.filter((candidate) => candidate.name === name)) {
    await request.delete(`/api/accounts/${String(account.id)}`);
  }
}

async function choose(page: Page, dialog: Locator, label: string, option: string): Promise<void> {
  await dialog.getByRole('combobox', { name: label }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

/** Fills the "New account" dialog the way a person does; every field the form requires. */
async function fillNewAccount(
  page: Page,
  dialog: Locator,
  values: { name: string; accountNumber: string; premium: string },
): Promise<void> {
  await dialog.getByLabel('Account name').fill(values.name);
  await dialog.getByLabel('Account number').fill(values.accountNumber);
  await choose(page, dialog, 'Segment', 'Mid-Market');
  await choose(page, dialog, 'Line', 'Marine Cargo');
  await choose(page, dialog, 'Broker', 'Aon Risk');
  await choose(page, dialog, 'Underwriter', 'Kate Johnson');
  await choose(page, dialog, 'Status', 'Active');
  await choose(page, dialog, 'Appetite', 'High');
  await choose(page, dialog, 'Winnability', 'Strong');
  await dialog.getByLabel('Renewal date').fill(renewalDate());
  await dialog.getByLabel('Premium', { exact: true }).fill(values.premium);
  await dialog.getByLabel('Triage').fill('120');
  await dialog.getByLabel('Address line 1').fill('1 Test Street');
  await dialog.getByLabel('Address line 2').fill('Testville, TS 00001');
}

/** The My accounts table, narrowed to the account of this name by the card's search. */
async function searchMyAccounts(page: Page, name: string): Promise<Locator> {
  await page.getByRole('searchbox', { name: 'Search my accounts' }).fill(name);
  return page.getByRole('table', { name: 'My accounts list' });
}

test.describe('managing accounts as an underwriter', () => {
  const NAME = 'Managed Holdings';

  test.beforeEach(async ({ page, request }) => {
    await removeAccountsNamed(request, NAME);
    await asRole(page, 'underwriter');
  });

  test.afterEach(async ({ request }) => {
    await removeAccountsNamed(request, NAME);
  });

  test('AC-TEST-03 AC-MANAGE-10 AC-MANAGE-11 AC-MANAGE-12 adds an account, finds it, edits its premium and deletes it', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    await page.getByRole('button', { name: '+ New' }).click();
    const dialog = page.getByRole('dialog', { name: 'New account' });
    await fillNewAccount(page, dialog, {
      name: NAME,
      accountNumber: accountNumber(),
      premium: '500000',
    });

    await dialog.getByRole('button', { name: 'Save' }).click();

    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/\/dashboard(\?.*)?$/);
    await expect(page.locator('app-toast', { hasText: 'Account added' })).toBeVisible();

    const table = await searchMyAccounts(page, NAME);
    const row = table.getByRole('row').filter({ has: page.getByRole('link', { name: NAME }) });
    await expect(row).toBeVisible();
    await expect(row).toContainText('$500K');

    await page.getByRole('button', { name: `Actions for ${NAME}` }).click();
    await page.getByRole('menuitem', { name: 'Edit' }).click();
    const editDialog = page.getByRole('dialog', { name: 'Edit account' });
    await expect(editDialog.getByLabel('Account name')).toHaveValue(NAME);
    await editDialog.getByLabel('Premium', { exact: true }).fill('750000');
    const update = page.waitForRequest(
      (request) => request.method() === 'PUT' && /\/api\/accounts\/\d+$/.test(request.url()),
    );
    await editDialog.getByRole('button', { name: 'Save' }).click();

    expect((await update).headers()['if-match']).toBe('1');
    await expect(editDialog).toHaveCount(0);
    await expect(page.locator('app-toast', { hasText: 'Account updated' })).toBeVisible();
    await expect(row).toContainText('$750K');
    await expect(row).not.toContainText('$500K');

    await page.getByRole('button', { name: `Actions for ${NAME}` }).click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();

    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(table.getByRole('link', { name: NAME })).toHaveCount(0);
  });

  test('AC-MANAGE-09 AC-MANAGE-10 a 409 on add marks the account number, keeps the dialog open and shows no error toast', async ({
    page,
  }) => {
    await page.route('**/api/accounts', async (route) => {
      if (route.request().method() === 'POST') {
        await route.fulfill({ status: 409, json: { error: 'Account number is in use' } });
      } else {
        await route.continue();
      }
    });
    await page.goto('/dashboard/accounts/new');
    const dialog = page.getByRole('dialog', { name: 'New account' });
    await fillNewAccount(page, dialog, {
      name: NAME,
      accountNumber: accountNumber(),
      premium: '500000',
    });

    await dialog.getByRole('button', { name: 'Save' }).click();

    await expect(dialog.getByText('This account number is already in use')).toBeVisible();
    await expect(dialog.getByLabel('Account number')).toHaveAttribute('aria-invalid', 'true');
    await expect(dialog.getByLabel('Account name')).toHaveValue(NAME);
    await expect(page.locator('app-toast')).toHaveCount(0);
  });

  test.describe('an account that exists', () => {
    let account: Account;

    test.beforeEach(async ({ request }) => {
      account = await createAccount(request, NAME);
    });

    test('AC-MANAGE-09 AC-MANAGE-11 a 412 on edit shows its message in the dialog, keeps it open and puts the row back', async ({
      page,
    }) => {
      await page.route(`**/api/accounts/${String(account.id)}`, async (route) => {
        if (route.request().method() === 'PUT') {
          await route.fulfill({ status: 412, json: { error: 'Version mismatch' } });
        } else {
          await route.continue();
        }
      });
      await page.goto(`/dashboard/accounts/${String(account.id)}/edit?q=${NAME}`);
      const dialog = page.getByRole('dialog', { name: 'Edit account' });
      await dialog.getByLabel('Premium', { exact: true }).fill('750000');

      await dialog.getByRole('button', { name: 'Save' }).click();

      await expect(dialog.getByRole('alert')).toHaveText(
        'This account was changed elsewhere. Reload to see the latest.',
      );
      await expect(page.locator('app-toast')).toHaveCount(0);
      // The page behind the modal dialog is hidden from the accessibility tree.
      await expect(page.locator('tr', { hasText: NAME })).toContainText('$500K');
      await expect(dialog.getByRole('button', { name: 'Save' })).toBeEnabled();
    });

    test('AC-MANAGE-09 AC-MANAGE-11 a failed edit shows a general error, keeps the dialog open and saves nothing', async ({
      page,
      request,
    }) => {
      await page.route(`**/api/accounts/${String(account.id)}`, async (route) => {
        if (route.request().method() === 'PUT') {
          await route.fulfill({ status: 500, json: { error: 'boom' } });
        } else {
          await route.continue();
        }
      });
      await page.goto(`/dashboard/accounts/${String(account.id)}/edit?q=${NAME}`);
      const dialog = page.getByRole('dialog', { name: 'Edit account' });
      await dialog.getByLabel('Premium', { exact: true }).fill('750000');

      await dialog.getByRole('button', { name: 'Save' }).click();

      await expect(dialog.getByRole('alert')).toHaveText(
        'The account could not be saved. Try again.',
      );
      await expect(page.locator('app-toast')).toHaveCount(0);
      const stored = (await (
        await request.get(`/api/accounts/${String(account.id)}`)
      ).json()) as Account;
      expect(stored.premium).toBe(500000);
    });
  });
});
