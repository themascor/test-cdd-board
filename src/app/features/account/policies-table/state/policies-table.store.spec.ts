import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { BASE_PATH_DEFAULT, type Account } from '@api/index';

import { DESIGN_POLICIES, MARITIME_LOGISTICS } from '../../data/account.fixture';
import { AccountStore } from '../../state/account.store';
import { PoliciesTableStore } from './policies-table.store';

const POLICIES_URL = '/api/policies?accountId=3';

function setup() {
  // The page's account store also fetches the unfiltered policies; it is faked here to its account.
  const account = signal<Account>(MARITIME_LOGISTICS);
  TestBed.configureTestingModule({
    providers: [
      { provide: AccountStore, useValue: { account } },
      PoliciesTableStore,
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: BASE_PATH_DEFAULT, useValue: '/api' },
    ],
  });
  return {
    account,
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
  it('AC-ACCT-21 totals the money columns over every row', async () => {
    const { store } = await setupLoaded();

    expect(store.totals()).toMatchObject({
      count: 4,
      expiringTech: 992500,
      expiringPremium: 1020000,
      renewalToTech: 1121000,
      renewalTech: 1137500,
      premium: 1150000,
    });
  });

  it('AC-ACCT-21 totals the rate change over the policies with an expiring premium only', async () => {
    const { store } = await setupLoaded();

    // The pending policy has none: (625,000 + 175,000 + 275,000 - 1,020,000) / 1,020,000.
    expect(store.totals().rateChange).toBeCloseTo(5.3922, 4);
  });

  it('AC-ACCT-21 weights the total loss ratio by premium over the policies that have a loss ratio', async () => {
    const { store } = await setupLoaded();

    // (22 x 625,000 + 55 x 175,000 + 78 x 275,000) / 1,075,000: the pending policy has none.
    expect(store.totals().lossRatio).toBeCloseTo(41.6977, 4);
  });

  it('AC-ACCT-21 has no total rate change or loss ratio when no row supports them', async () => {
    const { store, http } = setup();
    TestBed.tick();
    http.expectOne(POLICIES_URL).flush([DESIGN_POLICIES[2]]);
    await settle();

    expect(store.totals()).toMatchObject({ count: 1, rateChange: null, lossRatio: null });
  });

  it('AC-ACCT-21 totals nothing for no policies', async () => {
    const { store, http } = setup();
    TestBed.tick();
    http.expectOne(POLICIES_URL).flush([]);
    await settle();

    expect(store.totals()).toEqual({
      count: 0,
      expiringTech: 0,
      expiringPremium: 0,
      renewalToTech: 0,
      renewalTech: 0,
      premium: 0,
      rateChange: null,
      lossRatio: null,
    });
  });

  it('AC-ACCT-21 AC-STATE-02 recomputes the rate changes and totals when the policies change', async () => {
    const { store, http } = await setupLoaded();

    // A new query brings other policies: the derived values follow them, none is written by hand.
    store.setStatus('Pending');
    TestBed.tick();
    http
      .expectOne('/api/policies?accountId=3&status=Pending')
      .flush([{ ...DESIGN_POLICIES[2], expiringPremium: 50000, premium: 75000 }]);
    await settle();

    expect(store.rows()[0]?.rateChange).toBeCloseTo(50, 10);
    expect(store.totals()).toMatchObject({ count: 1, premium: 75000, rateChange: 50 });
  });

  it('AC-ACCT-22 AC-DATA-10 searches with q and filters with status, as one request per query', async () => {
    const { store, http } = await setupLoaded();

    store.setSearch('hull');
    TestBed.tick();
    http.expectOne('/api/policies?accountId=3&q=hull').flush([DESIGN_POLICIES[0]]);
    await settle();
    store.setStatus('Active');
    TestBed.tick();
    http.expectOne('/api/policies?accountId=3&q=hull&status=Active').flush([DESIGN_POLICIES[0]]);
    await settle();

    expect(store.query()).toEqual({ q: 'hull', status: 'Active' });
    expect(store.rows()).toHaveLength(1);
  });

  it('AC-ACCT-22 AC-DATA-10 drops the answer of a request a newer query replaced', async () => {
    const { store, http } = await setupLoaded();

    store.setSearch('first');
    TestBed.tick();
    const stale = http.expectOne('/api/policies?accountId=3&q=first');
    store.setSearch('second');
    TestBed.tick();
    const latest = http.expectOne('/api/policies?accountId=3&q=second');

    expect(stale.cancelled).toBe(true);
    latest.flush([DESIGN_POLICIES[1]]);
    await settle();
    expect(store.rows().map((row) => row.id)).toEqual([2]);
  });

  it('AC-ACCT-22 keeps the previous rows while the next query loads', async () => {
    const { store, http } = await setupLoaded();

    store.setStatus('Pending');
    TestBed.tick();
    const request = http.expectOne('/api/policies?accountId=3&status=Pending');

    expect(store.loading()).toBe(true);
    expect(store.rows()).toHaveLength(4);
    request.flush([DESIGN_POLICIES[2]]);
    await settle();
    expect(store.rows()).toHaveLength(1);
  });

  it('AC-ACCT-22 asks again for the new account when the route moves to another one', async () => {
    const { account, http } = await setupLoaded();

    account.set({ ...MARITIME_LOGISTICS, id: 4 });
    TestBed.tick();

    http.expectOne('/api/policies?accountId=4').flush([]);
  });

  it('AC-ACCT-22 shows every policy under one unlabelled group while not grouped', async () => {
    const { store } = await setupLoaded();

    expect(store.grouping()).toBe('none');
    expect(store.groups().map((group) => [group.label, group.rows.length])).toEqual([[null, 4]]);
  });

  it('AC-ACCT-22 groups the rows by status, in the order each status first appears', async () => {
    const { store } = await setupLoaded();

    store.setGrouping('status');

    expect(store.groups().map((group) => [group.label, group.rows.map((row) => row.id)])).toEqual([
      ['Active', [1, 2, 4]],
      ['Pending', [3]],
    ]);
  });

  it('AC-ACCT-22 groups the rows by line, and groups none again', async () => {
    const { store } = await setupLoaded();

    store.setGrouping('line');
    expect(store.groups().map((group) => group.label)).toEqual([
      'Marine Cargo',
      'General Liability',
      'Workers Comp',
      'Umbrella',
    ]);

    store.setGrouping('none');
    expect(store.groups()).toHaveLength(1);
  });

  it('AC-ACCT-21 totals every row whatever the grouping', async () => {
    const { store } = await setupLoaded();

    store.setGrouping('status');

    expect(store.totals().count).toBe(4);
    expect(store.totals().premium).toBe(1150000);
  });
});
