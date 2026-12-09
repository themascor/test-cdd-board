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
});
