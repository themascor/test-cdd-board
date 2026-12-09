import { expect, test, type Page } from '@playwright/test';

import { BOX_TOLERANCE_PX, expectColor } from './support/tokens';

/** The fields of a work queue item these tests read from the Mock API. */
interface Item {
  account: string;
  accountId: number;
  assigneeId: number;
}

/** The session's user, whose items the default tab, Assigned to me, shows (DEC-14). */
const SESSION_ID = 1;

/** Every work queue item, as the Mock API serves it. */
async function workQueue(page: Page): Promise<Item[]> {
  const response = await page.request.get('/api/workQueue');
  return (await response.json()) as Item[];
}

test.describe('Work Queue table', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByRole('table', { name: 'Work Queue items' })).toBeVisible();
  });

  test('AC-DASH-04 the actions button opens a menu whose "Open account" item navigates to /accounts/<accountId>', async ({
    page,
  }) => {
    const [first] = await workQueue(page);
    if (!first) throw new Error('the seed has no work queue item');

    await page
      .getByRole('table', { name: 'Work Queue items' })
      .getByRole('button', { name: `Actions for ${first.account}` })
      .click();
    await page.getByRole('menuitem', { name: 'Open account' }).click();

    await expect(page).toHaveURL(new RegExp(`/accounts/${String(first.accountId)}$`));
  });

  test('AC-DASH-05 AC-PERF-02 the rows scroll inside the card under a header that stays in place', async ({
    page,
  }) => {
    // The default tab, Assigned to me, shows the session's items.
    const items = (await workQueue(page)).filter((item) => item.assigneeId === SESSION_ID);
    if (items.length < 10) throw new Error('the seed has too few assigned work queue items');
    // The last row's position: the header row is row 1.
    const table = page.getByRole('table', { name: 'Work Queue items' });
    const lastRow = table.locator(`[role=row][aria-rowindex="${String(items.length + 1)}"]`);
    const card = page.getByRole('region', { name: 'Work Queue' });
    const header = table.getByRole('row').first();
    const cardBefore = await card.boundingBox();
    const headerBefore = await header.boundingBox();

    // Virtual scrolling: far fewer rows are in the page than there are items.
    const rendered = await table.getByRole('row').count();
    expect(rendered).toBeLessThan(items.length);
    await expect(lastRow).toHaveCount(0);

    await table.locator('cdk-virtual-scroll-viewport').evaluate((viewport) => {
      viewport.scrollTop = viewport.scrollHeight;
    });

    await expect(lastRow).toBeVisible();
    expect(await card.boundingBox()).toEqual(cardBefore);
    expect(await header.boundingBox()).toEqual(headerBefore);
    // The last row ends inside the card, under the header row.
    const lastBox = await lastRow.boundingBox();
    if (!cardBefore || !headerBefore || !lastBox) throw new Error('a box is missing');
    expect(lastBox.y).toBeGreaterThan(headerBefore.y + headerBefore.height);
    expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(cardBefore.y + cardBefore.height);
  });

  test('AC-DASH-05 the card keeps the design height of 551 px with every row loaded', async ({
    page,
  }) => {
    const box = await page.getByRole('region', { name: 'Work Queue' }).boundingBox();
    if (!box) throw new Error('the card has no box');

    expect(Math.abs(box.height - 551)).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
    expect(Math.abs(box.width - 1036)).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
  });

  test('AC-DASH-03 the header row, the alternate rows and the status dots use the design colours', async ({
    page,
  }) => {
    const rows = page.getByRole('row');

    await expectColor(rows.nth(0), 'background-color', '#252A3D');
    await expectColor(rows.nth(2), 'background-color', '#232838');
    // The first seed rows are New; a New dot is `color.primary`.
    await expectColor(rows.nth(1).locator('[data-dot]'), 'background-color', '#3B82F6');
    await expect(rows.nth(1).getByRole('cell').nth(4)).toHaveText(/^\d{2}\/\d{2}\/\d{4}$/);
  });

  test('AC-UI-06 the actions button transitions only its opacity, with the soft easing', async ({
    page,
  }) => {
    const button = page.getByRole('row').nth(1).getByRole('button');

    await expect(button).toHaveCSS('transition-property', 'opacity');
    await expect(button).toHaveCSS('transition-timing-function', 'cubic-bezier(0.22, 1, 0.36, 1)');
  });
});
