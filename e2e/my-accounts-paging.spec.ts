import { expect, test, type Page } from '@playwright/test';

/** The fields of an account these tests read from the Mock API. */
interface AccountRecord {
  name: string;
  status: string;
}

/** The accounts the Mock API serves for a query, and the total it counts. */
async function fromApi(page: Page, query: string) {
  const response = await page.request.get(`/api/accounts?${query}`);
  return {
    accounts: (await response.json()) as AccountRecord[],
    total: Number(response.headers()['x-total-count']),
  };
}

function names(page: Page) {
  return page.getByRole('table', { name: 'My accounts list' }).getByRole('row').getByRole('link');
}

/** The query params of the address bar, as a plain object. */
function addressParams(page: Page): Record<string, string> {
  return Object.fromEntries(new URL(page.url()).searchParams);
}

test.describe('My accounts paging and query params', () => {
  test('AC-DASH-16 the paginator steps through the pages of X-Total-Count and disables its ends', async ({
    page,
  }) => {
    const first = await fromApi(page, '_page=1&_limit=10');
    const pageCount = Math.ceil(first.total / 10);
    expect(pageCount).toBeGreaterThan(1);

    await page.goto('/dashboard');
    const previous = page.getByRole('button', { name: 'Previous' });
    const next = page.getByRole('button', { name: 'Next' });
    await expect(page.getByText(`Page 1 of ${String(pageCount)}`)).toBeVisible();
    await expect(previous).toBeDisabled();
    await expect(next).toBeEnabled();

    for (let current = 2; current <= pageCount; current++) {
      await next.click();
      const expected = await fromApi(page, `_page=${String(current)}&_limit=10`);
      await expect(page.getByText(`Page ${String(current)} of ${String(pageCount)}`)).toBeVisible();
      await expect(names(page)).toHaveText(expected.accounts.map((account) => account.name));
    }
    await expect(next).toBeDisabled();
    await expect(previous).toBeEnabled();

    await previous.click();
    await expect(
      page.getByText(`Page ${String(pageCount - 1)} of ${String(pageCount)}`),
    ).toBeVisible();
    expect(addressParams(page)['page']).toBe(String(pageCount - 1));
  });

  test('AC-DASH-17 every query param is restored from the address on reload', async ({ page }) => {
    const query = 'status=Active&appetite=High&sort=premium&order=desc&group=status';
    await page.goto(`/dashboard?${query}`);

    const expected = await fromApi(
      page,
      '_page=1&_limit=10&_sort=premium&_order=desc&status=Active&appetite=High',
    );
    expect(expected.accounts.length).toBeGreaterThan(0);
    await expect(names(page)).toHaveText(expected.accounts.map((account) => account.name));
    await expect(page.getByRole('columnheader', { name: 'Premium', exact: true })).toHaveAttribute(
      'aria-sort',
      'descending',
    );
    await expect(
      page.getByRole('rowheader', { name: `Active (${String(expected.accounts.length)})` }),
    ).toBeVisible();

    await page.reload();
    await expect(names(page)).toHaveText(expected.accounts.map((account) => account.name));
    expect(addressParams(page)).toEqual({
      status: 'Active',
      appetite: 'High',
      sort: 'premium',
      order: 'desc',
      group: 'status',
    });
  });

  test('AC-DASH-17 the search, a page and the grouping are written to the address and restored', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    await expect(names(page).first()).toBeVisible();

    await page.getByRole('searchbox', { name: 'Search my accounts' }).fill('a');
    await expect.poll(() => addressParams(page)['q']).toBe('a');
    const matches = await fromApi(page, '_page=1&_limit=10&q=a');
    await expect(names(page)).toHaveText(matches.accounts.map((account) => account.name));

    await page.getByRole('button', { name: 'Next' }).click();
    await expect.poll(() => addressParams(page)['page']).toBe('2');
    await page.getByRole('button', { name: 'Group', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Appetite' }).click();
    await expect.poll(() => addressParams(page)['group']).toBe('appetite');

    const pageTwo = await fromApi(page, '_page=2&_limit=10&q=a');
    await page.reload();
    // Grouped by appetite, the page's rows come in the groups' order, not the API's.
    await expect(page.getByRole('rowheader').first()).toBeVisible();
    const shown = await names(page).allTextContents();
    expect([...shown].sort()).toEqual(pageTwo.accounts.map((account) => account.name).sort());
    await expect(page.getByRole('searchbox', { name: 'Search my accounts' })).toHaveValue('a');
  });

  test('AC-DASH-17 a filter, search or sort change resets the page to 1', async ({ page }) => {
    await page.goto('/dashboard?page=2');
    await expect(page.getByText(/^Page 2 of /)).toBeVisible();

    await page.getByRole('button', { name: 'Sort' }).click();
    await page.getByRole('menuitem', { name: 'Premium Descending' }).click();
    await expect(page.getByText(/^Page 1 of /)).toBeVisible();
    expect(addressParams(page)['page']).toBeUndefined();

    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByText(/^Page 2 of /)).toBeVisible();
    await page.getByRole('button', { name: 'Filter' }).click();
    await page.getByRole('combobox', { name: 'Status' }).click();
    await page.getByRole('option', { name: 'Under review' }).click();
    await expect(page.getByText(/^Page 1 of 1$/)).toBeVisible();
    expect(addressParams(page)).toEqual({
      status: 'Under review',
      sort: 'premium',
      order: 'desc',
    });
  });

  test('AC-DASH-17 keeps the query params of the work queue tab', async ({ page }) => {
    await page.goto('/dashboard?wq=pending');
    await page.getByRole('button', { name: 'Next' }).click();

    await expect.poll(() => addressParams(page)['page']).toBe('2');
    expect(addressParams(page)['wq']).toBe('pending');
  });

  test('AC-DASH-17 the header search, which changes the address of the open Dashboard, searches My accounts', async ({
    page,
  }) => {
    await page.goto('/dashboard?status=Active');
    await expect(names(page).first()).toBeVisible();

    const header = page.getByRole('banner').getByRole('searchbox', { name: 'Search' });
    await header.fill('Maritime');
    await header.press('Enter');

    await expect(names(page)).toHaveText(['Maritime Logistics Corp']);
    await expect(page.getByRole('searchbox', { name: 'Search my accounts' })).toHaveValue(
      'Maritime',
    );
    expect(addressParams(page)).toEqual({ q: 'Maritime' });
  });

  test('AC-DASH-17 the Accounts tab link from a later page shows the first page again', async ({
    page,
  }) => {
    await page.goto('/dashboard?page=2');
    await expect(page.getByText(/^Page 2 of /)).toBeVisible();

    await page.getByRole('link', { name: 'Accounts' }).first().click();

    await expect(page.getByText(/^Page 1 of /)).toBeVisible();
  });

  test('AC-DASH-16 turning the page leaves the card where it is instead of scrolling the page to the top', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 600 });
    await page.goto('/dashboard');
    const next = page.getByRole('button', { name: 'Next' });
    await next.scrollIntoViewIfNeeded();
    const before = await page.evaluate(() => window.scrollY);
    expect(before).toBeGreaterThan(0);

    await next.click();
    await expect(page.getByText(/^Page 2 of /)).toBeVisible();
    // The router's own scroll waits a frame after the navigation: give it that frame.
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));

    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  });

  test('AC-DASH-19 "+ New" shows the info toast "Not available in this demo"', async ({ page }) => {
    await page.goto('/dashboard');
    await page.getByRole('button', { name: '+ New' }).click();

    await expect(page.getByText('Not available in this demo')).toBeVisible();
  });

  test('AC-DASH-20 a search that matches nothing shows the message, and "Clear filters" brings the accounts back', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    await expect(names(page).first()).toBeVisible();

    await page.getByRole('searchbox', { name: 'Search my accounts' }).fill('zzzzqq');
    await expect(page.getByText('No accounts match your filters')).toBeVisible();

    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(names(page).first()).toBeVisible();
    await expect(page.getByRole('searchbox', { name: 'Search my accounts' })).toHaveValue('');
    expect(addressParams(page)).toEqual({});
  });
});
