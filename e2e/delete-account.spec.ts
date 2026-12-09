// The role-based controls of My accounts and deleting an account from it (AC-MANAGE-01,
// AC-MANAGE-12, AC-MANAGE-13). Each test creates the account it deletes and removes what is left
// at the end, so the seeded data other tests read never changes (AD-25).

import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

import type { Account, AccountInput } from '@api/index';

import { expectColor } from './support/tokens';

const ROLE_KEY = 'cdd-board.role';
const DANGER = '#B93B3B';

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
  return String(93000 + Math.floor(Math.random() * 6000));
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

/** Removes an account the test is done with; one the test already deleted is fine. */
async function removeAccount(request: APIRequestContext, account: Account): Promise<void> {
  const res = await request.delete(`/api/accounts/${String(account.id)}`);
  expect([200, 404], 'DELETE /api/accounts/:id').toContain(res.status());
}

/** The My accounts table, showing only the account the test made: the search finds it by name. */
async function openMyAccountsFor(page: Page, name: string) {
  await page.goto(`/dashboard?q=${encodeURIComponent(name)}`);
  const table = page.getByRole('table', { name: 'My accounts list' });
  await expect(table.getByRole('link', { name })).toBeVisible();
  return table;
}

async function chooseDelete(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: `Actions for ${name}` }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
}

test.describe('My accounts controls by role', () => {
  test('AC-MANAGE-01 an underwriter sees "+ New" and "Open account", "Edit" and "Delete" in a row menu', async ({
    page,
  }) => {
    await asRole(page, 'underwriter');
    await page.goto('/dashboard');
    await expect(page.getByRole('button', { name: '+ New' })).toBeVisible();

    await page
      .getByRole('table', { name: 'My accounts list' })
      .getByRole('button', { name: /^Actions for / })
      .first()
      .click();

    await expect(page.getByRole('menuitem')).toHaveText(['Open account', 'Edit', 'Delete']);
  });

  test('AC-MANAGE-01 a viewer sees no "+ New" and only "Open account" in a row menu', async ({
    page,
  }) => {
    await asRole(page, 'viewer');
    await page.goto('/dashboard');
    await expect(
      page
        .getByRole('table', { name: 'My accounts list' })
        .getByRole('button', { name: /^Actions for / })
        .first(),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: '+ New' })).toHaveCount(0);

    await page
      .getByRole('table', { name: 'My accounts list' })
      .getByRole('button', { name: /^Actions for / })
      .first()
      .click();

    await expect(page.getByRole('menuitem')).toHaveText(['Open account']);
  });
});

test.describe('deleting an account', () => {
  const NAME = 'Doomed Holdings';
  let account: Account;

  test.beforeEach(async ({ request }) => {
    account = await createAccount(request, NAME);
  });

  test.afterEach(async ({ request }) => {
    await removeAccount(request, account);
  });

  test('AC-MANAGE-12 the dialog asks "Delete <name>?", puts the focus on Cancel and styles Delete as danger', async ({
    page,
  }) => {
    await openMyAccountsFor(page, NAME);

    await chooseDelete(page, NAME);

    const dialog = page.getByRole('alertdialog', { name: `Delete ${NAME}?` });
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByText(
        "This also deletes its policies, messages and work queue items. This can't be undone.",
      ),
    ).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await expectColor(dialog.getByRole('button', { name: 'Delete' }), 'background-color', DANGER);
  });

  test('AC-MANAGE-12 Cancel, Escape and the backdrop: the first two close the dialog, and nothing is deleted', async ({
    page,
    request,
  }) => {
    const table = await openMyAccountsFor(page, NAME);
    const dialog = page.getByRole('alertdialog');

    await chooseDelete(page, NAME);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    // The focus goes back to the row's actions button, not to the page.
    await expect(page.getByRole('button', { name: `Actions for ${NAME}` })).toBeFocused();

    await chooseDelete(page, NAME);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('button', { name: `Actions for ${NAME}` })).toBeFocused();

    // The backdrop doesn't close it (DEC-49).
    await chooseDelete(page, NAME);
    await page.mouse.click(5, 5);
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);

    await expect(table.getByRole('link', { name: NAME })).toBeVisible();
    expect((await request.get(`/api/accounts/${String(account.id)}`)).status()).toBe(200);
  });

  test('AC-MANAGE-13 confirming Delete removes the row, shows "Account deleted" and deletes the account', async ({
    page,
    request,
  }) => {
    const table = await openMyAccountsFor(page, NAME);

    await chooseDelete(page, NAME);
    const deleteRequest = page.waitForRequest(
      (request) =>
        request.method() === 'DELETE' &&
        request.url().endsWith(`/api/accounts/${String(account.id)}`),
    );
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    expect((await deleteRequest).headers()['if-match']).toBe(String(account.version));

    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(table.getByRole('link', { name: NAME })).toHaveCount(0);
    await expect(page.locator('app-toast', { hasText: 'Account deleted' })).toBeVisible();
    await expect
      .poll(async () => (await request.get(`/api/accounts/${String(account.id)}`)).status())
      .toBe(404);
  });

  test('AC-MANAGE-13 a failed delete puts the row back and shows the error toast', async ({
    page,
  }) => {
    await page.route(`**/api/accounts/${String(account.id)}`, async (route) => {
      if (route.request().method() === 'DELETE') {
        await route.fulfill({ status: 500, json: { error: 'boom' } });
      } else {
        await route.continue();
      }
    });
    const table = await openMyAccountsFor(page, NAME);

    await chooseDelete(page, NAME);
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();

    await expect(
      page.locator('app-toast', { hasText: 'Something went wrong. Try again.' }),
    ).toBeVisible({
      timeout: 15_000,
    });
    await expect(table.getByRole('link', { name: NAME })).toBeVisible();
    await expect(page.locator('app-toast', { hasText: 'Account deleted' })).toHaveCount(0);
  });
});
