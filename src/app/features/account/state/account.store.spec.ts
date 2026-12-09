import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

import { BASE_PATH_DEFAULT, type Account } from '../../../api/generated';
import { MARINE_CARGO_POLICY, MARITIME_LOGISTICS } from '../data/account.fixture';
import { AccountStore } from './account.store';

const GREENFIELD: Account = { ...MARITIME_LOGISTICS, id: 4, name: 'GreenField Energy Ltd' };

function setup() {
  const data = new BehaviorSubject<{ account: Account }>({ account: MARITIME_LOGISTICS });
  TestBed.configureTestingModule({
    providers: [
      AccountStore,
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: BASE_PATH_DEFAULT, useValue: '/api' },
      { provide: ActivatedRoute, useValue: { data } },
    ],
  });
  return {
    data,
    http: TestBed.inject(HttpTestingController),
    store: TestBed.inject(AccountStore),
  };
}

describe('AccountStore', () => {
  it('AC-ACCT-01 holds the account the route resolved', () => {
    const { store } = setup();

    expect(store.account()).toEqual(MARITIME_LOGISTICS);
  });

  it('AC-ACCT-01 follows the route to another account', () => {
    const { store, data } = setup();

    data.next({ account: GREENFIELD });

    expect(store.account().name).toBe('GreenField Energy Ltd');
  });

  it("AC-ACCT-01 loads the account's policies with GET /policies?accountId=, with no other filter", async () => {
    const { store, http } = setup();
    expect(store.policiesLoading()).toBe(false);

    TestBed.tick();
    const request = http.expectOne('/api/policies?accountId=3');
    expect(request.request.method).toBe('GET');
    expect(store.policiesLoading()).toBe(true);
    request.flush([MARINE_CARGO_POLICY]);
    await vi.waitFor(() => {
      expect(store.policies()).toEqual([MARINE_CARGO_POLICY]);
    });
    expect(store.policiesLoading()).toBe(false);
    expect(store.policiesFailed()).toBe(false);
  });

  it('AC-ACCT-01 has no policies before they load', () => {
    const { store } = setup();

    expect(store.policies()).toEqual([]);
  });

  it('AC-ACCT-01 loads the policies of the other account when the route changes', async () => {
    const { store, data, http } = setup();
    TestBed.tick();
    http.expectOne('/api/policies?accountId=3').flush([MARINE_CARGO_POLICY]);
    await vi.waitFor(() => {
      expect(store.policies()).toHaveLength(1);
    });

    data.next({ account: GREENFIELD });
    TestBed.tick();

    http.expectOne('/api/policies?accountId=4').flush([]);
    await vi.waitFor(() => {
      expect(store.policies()).toEqual([]);
    });
  });

  it('AC-ACCT-01 reports a failed policies request and loads again on reloadPolicies', async () => {
    const { store, http } = setup();
    TestBed.tick();
    http
      .expectOne('/api/policies?accountId=3')
      .flush({}, { status: 500, statusText: 'Server Error' });
    await vi.waitFor(() => {
      expect(store.policiesFailed()).toBe(true);
    });

    store.reloadPolicies();
    TestBed.tick();
    http.expectOne('/api/policies?accountId=3').flush([MARINE_CARGO_POLICY]);

    await vi.waitFor(() => {
      expect(store.policies()).toEqual([MARINE_CARGO_POLICY]);
    });
    expect(store.policiesFailed()).toBe(false);
  });
});
