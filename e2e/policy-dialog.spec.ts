import { expect, test, type Page } from '@playwright/test';

import { checkPage } from './support/page-checks';

const ROLE_KEY = 'cdd-board.role';
const ACCOUNT_PATH = '/accounts/3';
const NEW_PATH = '/accounts/3/policies/new';
const ACCOUNT_NAME = 'Maritime Logistics Corp';

/** Sets the role before the app starts, as the avatar menu would have left it. */
async function asRole(page: Page, role: 'underwriter' | 'viewer'): Promise<void> {
  await page.addInitScript(
    ([key, value]) => {
      localStorage.setItem(key, value);
    },
    [ROLE_KEY, role] as const,
  );
}

/** Opens the Account page and waits for the Policies table, which loads as it nears the viewport. */
async function openAccount(page: Page): Promise<void> {
  await page.goto(ACCOUNT_PATH);
  await page.locator('[data-placeholder="policies-table"]').scrollIntoViewIfNeeded();
  await page.getByRole('table', { name: 'Policies' }).waitFor();
}

test.describe('the policy dialog', () => {
  test('AC-A11Y-10 /accounts/3/policies/new with the dialog open has no serious axe violation', async ({
    page,
  }) => {
    await checkPage(page, NEW_PATH, {
      ready: page.getByRole('dialog', { name: 'New policy' }),
    });
  });

  test('AC-POL-02 "+ New" opens the "New policy" dialog over the Account page at policies/new', async ({
    page,
  }) => {
    await openAccount(page);

    await page.getByRole('button', { name: '+ New' }).click();

    const dialog = page.getByRole('dialog', { name: 'New policy' });
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(/\/accounts\/3\/policies\/new$/);
    // The dialog hides the page from assistive technology, so the heading is found by its tag.
    await expect(page.locator('h1', { hasText: ACCOUNT_NAME })).toBeVisible();
    await expect(dialog.getByLabel('Policy number')).toBeVisible();
  });

  test('AC-POL-02 a row menu "Edit" opens the "Edit policy" dialog holding that policy', async ({
    page,
  }) => {
    await openAccount(page);
    const policyNo = (
      await page
        .getByRole('table', { name: 'Policies' })
        .getByRole('row')
        .nth(1)
        .locator('td')
        .first()
        .innerText()
    )
      .split('\n')
      .pop()
      ?.trim();
    if (!policyNo) throw new Error('The first policy row has no policy number');

    await page.getByRole('button', { name: `Actions for policy ${policyNo}` }).click();
    await page.getByRole('menuitem', { name: 'Edit' }).click();

    const dialog = page.getByRole('dialog', { name: 'Edit policy' });
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(/\/accounts\/3\/policies\/\d+\/edit$/);
    await expect(dialog.getByLabel('Policy number')).toHaveValue(policyNo);
  });

  test('AC-POL-02 closing the "Edit policy" dialog keeps the page where it was, with its row menu button in view', async ({
    page,
  }) => {
    await openAccount(page);
    const actions = page.getByRole('button', { name: /^Actions for policy / }).first();
    await actions.click();
    await page.getByRole('menuitem', { name: 'Edit' }).click();
    await expect(page.getByRole('dialog', { name: 'Edit policy' })).toBeVisible();

    await page.keyboard.press('Escape');

    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).toHaveURL(/\/accounts\/3$/);
    await expect(actions).toBeInViewport();
  });

  test('AC-POL-02 Back after closing the dialog leaves the Account page instead of reopening it', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    await page.goto(ACCOUNT_PATH);
    await page.locator('[data-placeholder="policies-table"]').scrollIntoViewIfNeeded();
    await page.getByRole('button', { name: '+ New' }).click();
    await expect(page.getByRole('dialog', { name: 'New policy' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.goBack();

    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test('AC-POL-02 Escape closes the dialog, returns to /accounts/3 and gives the focus back to "+ New"', async ({
    page,
  }) => {
    await openAccount(page);
    await page.getByRole('button', { name: '+ New' }).click();
    await expect(page.getByRole('dialog', { name: 'New policy' })).toBeVisible();

    await page.keyboard.press('Escape');

    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).toHaveURL(/\/accounts\/3$/);
    await expect(page.getByRole('button', { name: '+ New' })).toBeFocused();
    // The page keeps its place: the button the focus came back to is still on screen.
    await expect(page.getByRole('button', { name: '+ New' })).toBeInViewport();
  });

  test('AC-POL-02 Cancel closes the dialog and returns to /accounts/3', async ({ page }) => {
    await openAccount(page);
    await page.getByRole('button', { name: '+ New' }).click();

    await page
      .getByRole('dialog', { name: 'New policy' })
      .getByRole('button', { name: 'Cancel' })
      .click();

    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).toHaveURL(/\/accounts\/3$/);
    await expect(page.getByRole('button', { name: '+ New' })).toBeInViewport();
  });

  test('AC-POL-02 a click on the backdrop closes the dialog and returns to /accounts/3', async ({
    page,
  }) => {
    await openAccount(page);
    await page.getByRole('button', { name: '+ New' }).click();
    await expect(page.getByRole('dialog', { name: 'New policy' })).toBeVisible();

    await page.mouse.click(5, 5);

    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).toHaveURL(/\/accounts\/3$/);
    await expect(page.getByRole('button', { name: '+ New' })).toBeInViewport();
  });

  test('AC-POL-02 the focus stays inside the dialog when Tab is pressed past its last control', async ({
    page,
  }) => {
    await page.goto(NEW_PATH);
    const dialog = page.getByRole('dialog', { name: 'New policy' });
    await expect(dialog).toBeVisible();

    for (let presses = 0; presses < 30; presses++) {
      await page.keyboard.press('Tab');
      const inside = await dialog.evaluate((element) => element.contains(document.activeElement));
      expect(inside).toBe(true);
    }
  });

  test('AC-POL-02 closing a dialog opened by URL leaves the Account page at /accounts/3', async ({
    page,
  }) => {
    await page.goto(NEW_PATH);
    await expect(page.getByRole('dialog', { name: 'New policy' })).toBeVisible();

    await page.keyboard.press('Escape');

    await expect(page).toHaveURL(/\/accounts\/3$/);
    await expect(page.getByRole('heading', { level: 1, name: ACCOUNT_NAME })).toBeVisible();
  });
});

test.describe('a viewer', () => {
  test('AC-POL-01 sees neither "+ New" nor a row menu', async ({ page }) => {
    await asRole(page, 'viewer');

    await openAccount(page);

    await expect(page.getByRole('button', { name: '+ New' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Actions for policy / })).toHaveCount(0);
  });

  test('AC-POL-03 is sent from the new policy URL to /accounts/3 with the toast "Only underwriters can edit policies"', async ({
    page,
  }) => {
    await asRole(page, 'viewer');

    await page.goto(NEW_PATH);

    await expect(page).toHaveURL(/\/accounts\/3$/);
    await expect(
      page.locator('app-toast', { hasText: 'Only underwriters can edit policies' }),
    ).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('AC-POL-03 is sent from the edit policy URL to /accounts/3 with the same toast', async ({
    page,
  }) => {
    await asRole(page, 'viewer');

    await page.goto('/accounts/3/policies/1/edit');

    await expect(page).toHaveURL(/\/accounts\/3$/);
    await expect(
      page.locator('app-toast', { hasText: 'Only underwriters can edit policies' }),
    ).toBeVisible();
  });
});
