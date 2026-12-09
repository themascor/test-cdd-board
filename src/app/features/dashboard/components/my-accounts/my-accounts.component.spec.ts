import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { render, screen, waitFor, within } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import { BASE_PATH_DEFAULT } from '../../../../api/generated';
import type { Account } from '../../../../api/generated';
import { provideTestTranslations } from '../../../../../testing';
import { MyAccounts } from './my-accounts.component';

const ACCOUNTS_URL = '/api/accounts?_page=1&_limit=10';

function account(id: number, name: string): Account {
  return {
    id,
    name,
    segment: 'Large Enterprise',
    status: 'Active',
    owner: 1,
    line: 'D&O Liability',
    broker: 'Willis Towers',
    renewalDate: '2025-04-16',
    premium: 2300000,
    ratedPremium: 2800000,
    lossRatio: 32,
    appetite: 'High',
    triage: 180,
    winnability: 'Very Strong',
    address: { line1: '1200 Innovation Way', line2: 'San Jose, CA 95134' },
    accountNumber: '48211',
    underwriter: 'Kate Johnson',
    logoUrl: null,
    stage: 'Quote',
    compliance: [],
    metrics: { lossRatioTarget: 50, premiumGrowthPct: 5.7, writtenPremium: 1, premiumTarget: 2 },
  };
}

async function renderCard() {
  const view = await render(MyAccounts, {
    providers: [
      provideTestTranslations(),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: BASE_PATH_DEFAULT, useValue: '/api' },
    ],
    routes: [],
  });
  return { ...view, http: view.fixture.debugElement.injector.get(HttpTestingController) };
}

describe('MyAccounts', () => {
  it('AC-DASH-10 titles the card "My accounts" and shows the first page of accounts in its table', async () => {
    const { http } = await renderCard();

    http
      .expectOne(ACCOUNTS_URL)
      .flush([account(1, 'NAMEX Tech Solutions'), account(2, 'Alliance Healthcare Systems')]);

    const card = await screen.findByRole('region', { name: 'My accounts' });
    expect(within(card).getByRole('heading', { name: 'My accounts' })).toBeTruthy();
    await waitFor(() => {
      expect(within(card).getAllByRole('row')).toHaveLength(3);
    });
    expect(within(card).getByText('NAMEX Tech Solutions')).toBeTruthy();
  });

  it('AC-DASH-10 shows a loading state until the accounts arrive, then an error with Retry that fetches again', async () => {
    const { http } = await renderCard();
    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy();

    http.expectOne(ACCOUNTS_URL).flush('boom', { status: 500, statusText: 'Server Error' });
    const retry = await screen.findByRole('button', { name: 'Retry' });
    await userEvent.setup().click(retry);
    http.expectOne(ACCOUNTS_URL).flush([account(1, 'NAMEX Tech Solutions')]);

    expect(await screen.findByText('NAMEX Tech Solutions')).toBeTruthy();
  });

  it('AC-DASH-12 typing in the search field refetches with q once, 300 ms after the last keystroke', async () => {
    const { http } = await renderCard();
    http.expectOne(ACCOUNTS_URL).flush([account(1, 'NAMEX Tech Solutions')]);
    const field = await screen.findByRole('searchbox', { name: 'Search my accounts' });

    await userEvent.setup().type(field, 'nam');
    http.expectNone((request) => request.url === '/api/accounts');

    await waitFor(
      () => {
        http.expectOne(`${ACCOUNTS_URL}&q=nam`).flush([account(1, 'NAMEX Tech Solutions')]);
      },
      { timeout: 1000 },
    );
    http.expectNone((request) => request.url === '/api/accounts');
  });

  it('AC-DASH-12 keeps the toolbar and the previous rows on screen while the next response is loading', async () => {
    const { http } = await renderCard();
    http.expectOne(ACCOUNTS_URL).flush([account(1, 'NAMEX Tech Solutions')]);
    const field = await screen.findByRole('searchbox', { name: 'Search my accounts' });

    await userEvent.setup().type(field, 'x');
    const pending = await waitFor(() => http.expectOne(`${ACCOUNTS_URL}&q=x`), { timeout: 1000 });

    expect(screen.getByRole('searchbox', { name: 'Search my accounts' })).toBe(field);
    expect(screen.getByText('NAMEX Tech Solutions')).toBeTruthy();
    pending.flush([]);
  });

  it('AC-DASH-13 the Filter panel refetches with status and appetite', async () => {
    const { http } = await renderCard();
    http.expectOne(ACCOUNTS_URL).flush([account(1, 'NAMEX Tech Solutions')]);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Filter' }));
    const panel = await screen.findByRole('dialog', { name: 'Filters' });
    expect(within(panel).getByRole('combobox', { name: 'Status' })).toBeTruthy();

    await user.click(within(panel).getByRole('combobox', { name: 'Status' }));
    const statuses = within(await screen.findByRole('listbox')).getAllByRole('option');
    expect(statuses.map((option) => option.textContent.trim())).toEqual([
      'All',
      'Active',
      'Under review',
    ]);
    await user.click(screen.getByRole('option', { name: 'Under review' }));
    await waitFor(() => {
      http.expectOne(`${ACCOUNTS_URL}&status=Under%20review`).flush([]);
    });

    await user.click(within(panel).getByRole('combobox', { name: 'Appetite' }));
    const appetites = within(await screen.findByRole('listbox')).getAllByRole('option');
    expect(appetites.map((option) => option.textContent.trim())).toEqual([
      'All',
      'High',
      'Medium',
      'Cautious',
    ]);
    await user.click(screen.getByRole('option', { name: 'High' }));
    await waitFor(() => {
      http.expectOne(`${ACCOUNTS_URL}&status=Under%20review&appetite=High`).flush([]);
    });

    await user.click(within(panel).getByRole('combobox', { name: 'Status' }));
    await user.click(await screen.findByRole('option', { name: 'All' }));
    await waitFor(() => {
      http.expectOne(`${ACCOUNTS_URL}&appetite=High`).flush([]);
    });
  });

  it('AC-DASH-14 the Sort menu refetches with _sort and _order, and the sorted header carries aria-sort', async () => {
    const { http } = await renderCard();
    http.expectOne(ACCOUNTS_URL).flush([account(1, 'NAMEX Tech Solutions')]);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Sort' }));
    const menu = await screen.findByRole('menu', { name: 'Sort' });
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .filter((item) => item.textContent.includes('Ascending'))
        .map((item) => item.textContent.replace(/\s*Ascending\s*$/, '').trim()),
    ).toEqual(['Account name', 'Renewal date', 'Premium', 'Loss ratio', 'Triage']);

    await user.click(within(menu).getByRole('menuitem', { name: 'Loss ratio Descending' }));
    await waitFor(() => {
      http.expectOne(`${ACCOUNTS_URL}&_sort=lossRatio&_order=desc`).flush([account(2, 'Alliance')]);
    });

    const header = await screen.findByRole('columnheader', { name: 'Loss ratio' });
    expect(header.getAttribute('aria-sort')).toBe('descending');
    expect(screen.getByRole('columnheader', { name: 'Premium' }).hasAttribute('aria-sort')).toBe(
      false,
    );
  });

  it('AC-DASH-12 shows the Group button and "+ New" beside Filter and Sort', async () => {
    const { http } = await renderCard();
    http.expectOne(ACCOUNTS_URL).flush([account(1, 'NAMEX Tech Solutions')]);

    for (const name of ['Filter', 'Sort', 'Group', '+ New']) {
      expect(await screen.findByRole('button', { name })).toBeTruthy();
    }
  });
});
