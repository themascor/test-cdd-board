import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { DeferBlockBehavior, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { screen } from '@testing-library/angular';

import { BASE_PATH_DEFAULT } from '@api/index';
import { provideTestTranslations } from '@testing/index';

import { ACCOUNT_ROUTES as routes } from './account.routes';
import { MARINE_CARGO_POLICY, MARITIME_LOGISTICS } from './data/account.fixture';
import { PoliciesTableStore } from './policies-table/state/policies-table.store';
import { AccountStore } from './state/account.store';

@Component({ template: '' })
class Elsewhere {}

const GREENFIELD = { ...MARITIME_LOGISTICS, id: 4, name: 'GreenField Energy Ltd' };

function setup() {
  TestBed.configureTestingModule({
    deferBlockBehavior: DeferBlockBehavior.Manual,
    providers: [
      provideRouter([
        { path: 'accounts/:id', loadChildren: () => routes },
        { path: 'elsewhere', component: Elsewhere },
      ]),
      provideTestTranslations(),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: BASE_PATH_DEFAULT, useValue: '/api' },
    ],
  });
  return { http: TestBed.inject(HttpTestingController) };
}

/** Navigates to an account and answers the resolver's request with `account`. */
async function visit(
  harness: RouterTestingHarness,
  http: HttpTestingController,
  account: typeof MARITIME_LOGISTICS,
) {
  const navigation = harness.navigateByUrl(`/accounts/${String(account.id)}`);
  (await vi.waitFor(() => http.expectOne(`/api/accounts/${String(account.id)}`))).flush({
    ...account,
  }); // a fresh object, as every response is
  await navigation;
  TestBed.tick();
}

describe('account routes', () => {
  it('AC-ARCH-09 AD-20 provide the account store, so the page injects none and its sections share one', () => {
    expect(routes[0]?.providers).toContain(AccountStore);
  });

  it('AC-POL-07 AD-20 provide the policies-table store, so the table and the policy dialog save through one instance', () => {
    expect(routes[0]?.providers).toContain(PoliciesTableStore);
  });

  it('AC-ARCH-09 AC-ACCT-01 the sections read the resolved account and its policies from the store the route provides', async () => {
    const { http } = setup();
    const harness = await RouterTestingHarness.create();

    await visit(harness, http, MARITIME_LOGISTICS);

    http.expectOne('/api/policies?accountId=3').flush([MARINE_CARGO_POLICY]);
    expect(screen.getByRole('heading', { level: 1, name: 'Maritime Logistics Corp' })).toBeTruthy();
    expect(await screen.findByRole('heading', { level: 3, name: 'Marine Cargo' })).toBeTruthy();
  });

  it('AC-ACCT-01 the store follows the route to another account', async () => {
    const { http } = setup();
    const harness = await RouterTestingHarness.create();
    await visit(harness, http, MARITIME_LOGISTICS);
    http.expectOne('/api/policies?accountId=3').flush([]);

    await visit(harness, http, GREENFIELD);

    http.expectOne('/api/policies?accountId=4').flush([]);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'GreenField Energy Ltd' }),
    ).toBeTruthy();
  });

  it('AC-ACCT-01 a visit to the same account again fetches its policies again', async () => {
    const { http } = setup();
    const harness = await RouterTestingHarness.create();
    await visit(harness, http, MARITIME_LOGISTICS);
    http.expectOne('/api/policies?accountId=3').flush([]);
    await harness.navigateByUrl('/elsewhere');

    await visit(harness, http, MARITIME_LOGISTICS);

    http.expectOne('/api/policies?accountId=3').flush([MARINE_CARGO_POLICY]);
    expect(await screen.findByRole('heading', { level: 3, name: 'Marine Cargo' })).toBeTruthy();
  });
});
