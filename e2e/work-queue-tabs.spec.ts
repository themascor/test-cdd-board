import { expect, test, type Page } from '@playwright/test';

import { expectColor } from './support/tokens';

/** The fields of a work queue item these tests read from the Mock API. */
interface Item {
  account: string;
  status: string;
}

/** Every work queue item, as the Mock API serves it. */
async function workQueue(page: Page): Promise<Item[]> {
  const response = await page.request.get('/api/workQueue');
  return (await response.json()) as Item[];
}

/** The names of the first rows of the table: the virtual viewport renders only the visible ones. */
async function firstClients(page: Page, count: number): Promise<string[]> {
  const rows = page.getByRole('tabpanel').getByRole('row');
  await expect(rows.nth(count)).toBeVisible();
  const names: string[] = [];
  for (let i = 1; i <= count; i++) {
    names.push(
      (await rows.nth(i).getByRole('cell').nth(1).locator('div').first().textContent())?.trim() ??
        '',
    );
  }
  return names;
}

test.describe('Work Queue tabs', () => {
  test('AC-DASH-01 the tabs show the counts the seed gives (DEC-01)', async ({ page }) => {
    await page.goto('/dashboard');

    await expect(page.getByRole('tab')).toHaveText([
      'Assigned to me (12)',
      'Pending Review (8)',
      'Referrals (3)',
    ]);
  });

  test('AC-DASH-01 the selected tab is filled with color.primary, the others with color.surface-sunken', async ({
    page,
  }) => {
    await page.goto('/dashboard');

    const [selected, other] = [page.getByRole('tab').first(), page.getByRole('tab').nth(1)];
    await expectColor(selected, 'background-color', '#3B82F6');
    await expectColor(other, 'background-color', '#0C0F17');
    await expect(selected).toHaveCSS('border-radius', '16px');
  });

  test('AC-DASH-02 selecting a tab shows its rows, marks it selected and puts it in query param wq, and a reload restores it', async ({
    page,
  }) => {
    const items = await workQueue(page);
    const [firstPending] = items.filter((item) => item.status === 'Pending Review');
    await page.goto('/dashboard');

    await page.getByRole('tab', { name: /^Pending Review/ }).click();

    await expect(page).toHaveURL(/\/dashboard\?wq=pending$/);
    await expect(page.getByRole('tab', { name: /^Pending Review/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(page.getByRole('tab', { name: /^Assigned to me/ })).toHaveAttribute(
      'aria-selected',
      'false',
    );
    const pendingCount = items.filter((item) => item.status === 'Pending Review').length;
    const rowStatuses = page.getByRole('tabpanel').getByRole('row').getByText('Pending Review');
    await expect(rowStatuses).toHaveCount(pendingCount);
    expect((await firstClients(page, 1))[0]).toBe(firstPending?.account);

    await page.reload();

    await expect(page.getByRole('tab', { name: /^Pending Review/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(
      page.getByRole('tabpanel').getByRole('row').getByText('Pending Review'),
    ).toHaveCount(pendingCount);
  });

  test('AC-DASH-02 without query param wq the Assigned to me tab is selected', async ({ page }) => {
    await page.goto('/dashboard?wq=nonsense');

    await expect(page.getByRole('tab', { name: /^Assigned to me/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  test('AC-A11Y-07 the arrow keys move between the tabs, and only the selected tab is in the tab order', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    const [assigned, pending, referrals] = [
      page.getByRole('tab', { name: /^Assigned to me/ }),
      page.getByRole('tab', { name: /^Pending Review/ }),
      page.getByRole('tab', { name: /^Referrals/ }),
    ];
    await expect(assigned).toHaveAttribute('tabindex', '0');
    await expect(pending).toHaveAttribute('tabindex', '-1');

    await assigned.focus();
    await page.keyboard.press('ArrowRight');
    await expect(pending).toBeFocused();
    await expect(pending).toHaveAttribute('tabindex', '0');
    await expect(assigned).toHaveAttribute('tabindex', '-1');

    await page.keyboard.press('End');
    await expect(referrals).toBeFocused();
    await expect(page).toHaveURL(/wq=referrals$/);

    await page.keyboard.press('ArrowRight');
    await expect(assigned).toBeFocused();
  });
});
