import { expect, test, type Page } from '@playwright/test';

import { BOX_TOLERANCE_PX, expectColor } from './support/tokens';

/** The fields of an account these tests read from the Mock API. */
interface AccountRecord {
  name: string;
  status: string;
  appetite: string;
  premium: number;
}

const ACCOUNTS_PATH = '/api/accounts?';

/** The names in the table's rows, in order. */
function names(page: Page) {
  return page.getByRole('table', { name: 'My accounts list' }).getByRole('row').getByRole('link');
}

/** Waits for the next accounts request that the card makes and returns its URL. */
function nextAccountsRequest(page: Page, action: () => Promise<void>) {
  return Promise.all([
    page.waitForRequest(
      (request) => request.url().includes(ACCOUNTS_PATH) && request.method() === 'GET',
    ),
    action(),
  ]).then(([request]) => new URL(request.url()));
}

test.describe('My accounts toolbar', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/dashboard');
    await expect(names(page).first()).toBeVisible();
  });

  test('AC-DASH-12 typing refetches with q after the debounce and shows only the matching accounts', async ({
    page,
  }) => {
    const requests: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes(ACCOUNTS_PATH)) requests.push(request.url());
    });
    const field = page.getByRole('searchbox', { name: 'Search my accounts' });

    await field.pressSequentially('alliance', { delay: 30 });
    await expect(names(page)).toHaveText(['Alliance Healthcare Systems']);

    // One request for the whole word, not one per keystroke.
    expect(requests).toHaveLength(1);
    expect(new URL(requests[0] ?? '').searchParams.get('q')).toBe('alliance');
  });

  test('AC-DASH-13 the Filter panel filters by status and appetite through the Mock API', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Filter' }).click();
    const panel = page.getByRole('dialog', { name: 'Filters' });
    await expect(panel).toBeVisible();

    const statusUrl = await nextAccountsRequest(page, async () => {
      await panel.getByRole('combobox', { name: 'Status' }).click();
      await page.getByRole('option', { name: 'Under review' }).click();
    });
    expect(statusUrl.searchParams.get('status')).toBe('Under review');

    const appetiteUrl = await nextAccountsRequest(page, async () => {
      await panel.getByRole('combobox', { name: 'Appetite' }).click();
      await page.getByRole('option', { name: 'Cautious' }).click();
    });
    expect(appetiteUrl.searchParams.get('status')).toBe('Under review');
    expect(appetiteUrl.searchParams.get('appetite')).toBe('Cautious');

    const expected = (await (
      await page.request.get(appetiteUrl.pathname + appetiteUrl.search)
    ).json()) as AccountRecord[];
    expect(expected.length).toBeGreaterThan(0);
    // The Mock API did the filtering: every record it returned has both chosen values.
    for (const account of expected) {
      expect(account.status).toBe('Under review');
      expect(account.appetite).toBe('Cautious');
    }
    await expect(names(page)).toHaveText(expected.map((account) => account.name));
  });

  test('AC-DASH-14 the Sort menu sorts through the Mock API and the sorted header carries aria-sort', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Sort' }).click();

    const url = await nextAccountsRequest(page, async () => {
      await page.getByRole('menuitem', { name: 'Premium Descending' }).click();
    });
    expect(url.searchParams.get('_sort')).toBe('premium');
    expect(url.searchParams.get('_order')).toBe('desc');

    const expected = (await (
      await page.request.get(url.pathname + url.search)
    ).json()) as AccountRecord[];
    const premiums = expected.map((account) => account.premium);
    expect(premiums).toEqual([...premiums].sort((a, b) => b - a));
    await expect(names(page)).toHaveText(expected.map((account) => account.name));
    await expect(page.getByRole('columnheader', { name: 'Premium', exact: true })).toHaveAttribute(
      'aria-sort',
      'descending',
    );
    await expect(
      page.getByRole('columnheader', { name: 'Loss ratio', exact: true }),
    ).not.toHaveAttribute('aria-sort', /.*/);

    await page.getByRole('button', { name: 'Sort' }).click();
    await page.getByRole('menuitem', { name: 'Account name Ascending' }).click();
    await expect(page.getByRole('columnheader', { name: 'Account name/type' })).toHaveAttribute(
      'aria-sort',
      'ascending',
    );
  });

  test('AC-DASH-12 the toolbar sits in the design positions with the design colours', async ({
    page,
  }) => {
    const card = await page.getByRole('region', { name: 'My accounts' }).boundingBox();
    const sort = await page.getByRole('button', { name: 'Sort' }).boundingBox();
    if (!card || !sort) throw new Error('the card or the Sort button has no box');

    // Design: Sort is 100 x 28 px, 579 px right of the card's left edge and 16 px below its top.
    expect(Math.abs(sort.width - 100)).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
    expect(Math.abs(sort.height - 28)).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
    expect(Math.abs(sort.x - card.x - 579)).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
    await expectColor(page.getByRole('button', { name: 'Sort' }), 'border-top-color', '#3B82F6');
    await expectColor(page.getByRole('button', { name: '+ New' }), 'background-color', '#3B82F6');
  });
});
