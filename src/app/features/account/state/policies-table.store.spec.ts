import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

import { BASE_PATH_DEFAULT, type Account } from '../../../api/generated';
import { DESIGN_POLICIES, MARITIME_LOGISTICS } from '../data/account.fixture';
import { AccountStore } from './account.store';
import { PoliciesTableStore } from './policies-table.store';

const POLICIES_URL = '/api/policies?accountId=3';

function setup() {
  const data = new BehaviorSubject<{ account: Account }>({ account: MARITIME_LOGISTICS });
  TestBed.configureTestingModule({
    providers: [
      AccountStore,
      PoliciesTableStore,
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: BASE_PATH_DEFAULT, useValue: '/api' },
      { provide: ActivatedRoute, useValue: { data } },
    ],
  });
  return {
    data,
    http: TestBed.inject(HttpTestingController),
    store: TestBed.inject(PoliciesTableStore),
  };
}

/** Lets the pipeline take in a response that was just flushed. */
async function settle(): Promise<void> {
  await TestBed.inject(ApplicationRef).whenStable();
}

/** Starts the store's pipeline and answers its first request with the design's four policies. */
async function setupLoaded() {
  const setupResult = setup();
  TestBed.tick();
  setupResult.http.expectOne(POLICIES_URL).flush(DESIGN_POLICIES);
  await settle();
  return setupResult;
}

describe('PoliciesTableStore', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  it("AC-ACCT-19 loads the account's policies with GET /policies?accountId= and holds one row each", async () => {
    const { store, http } = setup();
    TestBed.tick();

    expect(store.loading()).toBe(true);
    const request = http.expectOne(POLICIES_URL);
    expect(request.request.method).toBe('GET');
    request.flush(DESIGN_POLICIES);
    await settle();

    expect(store.loading()).toBe(false);
    expect(store.failed()).toBe(false);
    expect(store.hasLoaded()).toBe(true);
    expect(store.rows().map((row) => [row.id, row.line, row.policyNo, row.status])).toEqual([
      [1, 'Marine Cargo', '17030212', 'Active'],
      [2, 'General Liability', '4631092', 'Active'],
      [3, 'Workers Comp', '9182371', 'Pending'],
      [4, 'Umbrella', '5274936', 'Active'],
    ]);
  });

  it('AC-ACCT-19 reports a failed load, and loads again on reload', async () => {
    const { store, http } = setup();
    TestBed.tick();

    http.expectOne(POLICIES_URL).flush('boom', { status: 500, statusText: 'Server Error' });
    await settle();
    expect(store.failed()).toBe(true);
    expect(store.rows()).toEqual([]);

    store.reload();
    TestBed.tick();
    http.expectOne(POLICIES_URL).flush(DESIGN_POLICIES);
    await settle();

    expect(store.failed()).toBe(false);
    expect(store.rows()).toHaveLength(4);
  });

  it('AC-ACCT-20 computes each rate change from the expiring to the renewal premium, and has none without an expiring premium', async () => {
    const { store } = await setupLoaded();

    // (625,000 - 605,000) / 605,000, (175,000 - 165,000) / 165,000, none, (275,000 - 250,000) / 250,000
    const rates = store.rows().map((row) => row.rateChange);
    expect(rates[0]).toBeCloseTo(3.3058, 4);
    expect(rates[1]).toBeCloseTo(6.0606, 4);
    expect(rates[2]).toBeNull();
    expect(rates[3]).toBeCloseTo(10, 10);
  });

  it('AC-ACCT-20 carries the policy fields a row shows, with a missing loss ratio as null', async () => {
    const { store } = await setupLoaded();

    expect(store.rows()[0]).toMatchObject({
      effective: '2026-06-30',
      expiration: '2027-06-30',
      expiringTech: 587500,
      expiringPremium: 605000,
      renewalToTech: 610000,
      renewalTech: 620000,
      premium: 625000,
      lossRatio: 22,
    });
    expect(store.rows()[2]).toMatchObject({ effective: null, expiration: null, lossRatio: null });
  });
});
