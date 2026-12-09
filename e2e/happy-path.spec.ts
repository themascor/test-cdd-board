import { expect, test, type Page } from '@playwright/test';

/** The account the happy path adds a policy to: no other e2e test counts its policies. */
const ACCOUNT = { id: 2, name: 'Alliance Healthcare Systems', policies: 3 };
const POLICY_NO = 'PL-HAPPY-0001';

/** The fields of an account these tests read from the Mock API. */
interface AccountRecord {
  name: string;
  status: string;
}

function names(page: Page) {
  return page.getByRole('table', { name: 'My accounts list' }).getByRole('row').getByRole('link');
}

/** The Policies table, once the section has loaded as it neared the viewport. */
async function policiesTable(page: Page) {
  await page.locator('[data-placeholder="policies-table"]').scrollIntoViewIfNeeded();
  const table = page.getByRole('table', { name: 'Policies' });
  await table.waitFor();
  return table;
}

test.describe('the happy path', () => {
  test('AC-TEST-01 AC-POL-07 filters My accounts by status, keeps the filter on reload, opens an account and adds a policy that shows in the Policies table with the new TOTAL', async ({
    page,
  }) => {
    // Dashboard: filter My accounts by status.
    await page.goto('/dashboard');
    await expect(names(page).first()).toBeVisible();
    await page.getByRole('button', { name: 'Filter' }).click();
    const panel = page.getByRole('dialog', { name: 'Filters' });
    await panel.getByRole('combobox', { name: 'Status' }).click();
    await page.getByRole('option', { name: 'Under review' }).click();
    await expect.poll(() => new URL(page.url()).searchParams.get('status')).toBe('Under review');

    // The Mock API did the filtering, and the filter survives a reload.
    const expected = (await (
      await page.request.get('/api/accounts?_page=1&_limit=10&status=Under%20review')
    ).json()) as AccountRecord[];
    expect(expected.length).toBeGreaterThan(0);
    await page.reload();
    await expect(names(page)).toHaveText(expected.map((account) => account.name));
    expect(new URL(page.url()).searchParams.get('status')).toBe('Under review');

    // Open the account.
    await names(page).filter({ hasText: ACCOUNT.name }).click();
    await expect(page).toHaveURL(new RegExp(`/accounts/${String(ACCOUNT.id)}$`));
    await expect(page.getByRole('heading', { level: 1, name: ACCOUNT.name })).toBeVisible();
    const table = await policiesTable(page);
    await expect(table.getByText(`TOTAL (${String(ACCOUNT.policies)})`)).toBeVisible();

    // Add a policy as an underwriter.
    await page.getByRole('button', { name: '+ New' }).click();
    const dialog = page.getByRole('dialog', { name: 'New policy' });
    await dialog.getByLabel('Policy number').fill(POLICY_NO);
    await dialog.getByRole('combobox', { name: 'Line' }).click();
    await page.getByRole('option', { name: 'Property' }).click();
    await dialog.getByLabel('Renewal premium').fill('150000');
    await dialog.getByLabel('Expiring premium').fill('140000');
    const save = dialog.getByRole('button', { name: 'Save' });
    await expect(save).toBeEnabled();
    await save.click();

    // The dialog closes, and the policy shows in the table with the new TOTAL row.
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`/accounts/${String(ACCOUNT.id)}$`));
    await expect(table.getByText(POLICY_NO, { exact: true })).toBeVisible();
    await expect(table.getByText(`TOTAL (${String(ACCOUNT.policies + 1)})`)).toBeVisible();

    // The Mock API holds it, so a reload shows it too.
    const stored = (await (
      await page.request.get(`/api/policies?accountId=${String(ACCOUNT.id)}`)
    ).json()) as { policyNo: string; version: number }[];
    expect(stored.find((policy) => policy.policyNo === POLICY_NO)?.version).toBe(1);
  });

  test('AC-POL-07 a save the server refuses puts the table back, keeps the dialog open and says so', async ({
    page,
  }) => {
    await page.route('**/api/policies', async (route) => {
      if (route.request().method() === 'POST') {
        await route.fulfill({ status: 500, json: { error: 'boom' } });
      } else {
        await route.continue();
      }
    });
    await page.goto(`/accounts/${String(ACCOUNT.id)}`);
    await policiesTable(page);
    // The open dialog hides the page from the accessibility tree, so the table is found by its tag.
    const table = page.locator('app-policies-table');
    const total = table.locator('tfoot td').first();
    const before = await total.innerText();

    await page.getByRole('button', { name: '+ New' }).click();
    const dialog = page.getByRole('dialog', { name: 'New policy' });
    await dialog.getByLabel('Policy number').fill('PL-FAILS-0001');
    await dialog.getByRole('combobox', { name: 'Line' }).click();
    await page.getByRole('option', { name: 'Property' }).click();
    await dialog.getByLabel('Renewal premium').fill('1000');
    await expect(dialog.getByRole('button', { name: 'Save' })).toBeEnabled();
    await dialog.getByRole('button', { name: 'Save' }).click();

    await expect(
      page.locator('app-toast', { hasText: 'Something went wrong. Try again.' }),
    ).toBeVisible();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Save' })).toBeEnabled();
    await expect(table.getByText('PL-FAILS-0001', { exact: true })).toHaveCount(0);
    await expect(total).toHaveText(before);
  });

  test('AC-POL-07 keeps the dialog open while the policy is saving: Escape and the backdrop do nothing until the answer comes', async ({
    page,
  }) => {
    let answer: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      answer = resolve;
    });
    await page.route('**/api/policies', async (route) => {
      if (route.request().method() === 'POST') {
        await held;
        await route.fulfill({ status: 500, json: { error: 'boom' } });
      } else {
        await route.continue();
      }
    });
    await page.goto(`/accounts/${String(ACCOUNT.id)}`);
    await policiesTable(page);
    await page.getByRole('button', { name: '+ New' }).click();
    const dialog = page.getByRole('dialog', { name: 'New policy' });
    await dialog.getByLabel('Policy number').fill('PL-HELD-0001');
    await dialog.getByRole('combobox', { name: 'Line' }).click();
    await page.getByRole('option', { name: 'Property' }).click();
    await dialog.getByLabel('Renewal premium').fill('1000');
    await expect(dialog.getByRole('button', { name: 'Save' })).toBeEnabled();
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog.getByRole('button', { name: 'Saving…' })).toBeDisabled();

    await page.keyboard.press('Escape');
    await page.mouse.click(5, 5);
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(/\/accounts\/2\/policies\/new$/);

    answer();
    await expect(dialog.getByRole('button', { name: 'Save' })).toBeEnabled();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});
