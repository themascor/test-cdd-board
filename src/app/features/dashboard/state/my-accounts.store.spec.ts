import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { BASE_PATH_DEFAULT } from '../../../api/generated';
import type { Account } from '../../../api/generated';
import { MyAccountsStore } from './my-accounts.store';

function account(id: number, name: string): Account {
  return {
    id,
    name,
    segment: 'Mid-Market',
    status: 'Active',
    owner: 1,
    line: 'Cyber Liability',
    broker: 'Aon Risk',
    renewalDate: '2025-06-30',
    premium: 1700000,
    ratedPremium: 1900000,
    lossRatio: 38,
    appetite: 'Medium',
    triage: 165,
    winnability: 'Strong',
    address: { line1: '88 Medical Center Drive', line2: 'Boston, MA 02115' },
    accountNumber: '50927',
    underwriter: 'David Park',
    logoUrl: null,
    stage: 'Review',
    compliance: [],
    metrics: { lossRatioTarget: 55, premiumGrowthPct: 9.4, writtenPremium: 1, premiumTarget: 2 },
  };
}

/** Lets the resource take in a response that was just flushed. */
async function settle(): Promise<void> {
  await TestBed.inject(ApplicationRef).whenStable();
}

function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: BASE_PATH_DEFAULT, useValue: '/api' },
      MyAccountsStore,
    ],
  });
  return { store: TestBed.inject(MyAccountsStore), http: TestBed.inject(HttpTestingController) };
}

describe('MyAccountsStore', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  it('AC-DASH-10 loads the first page of 10 accounts and holds them in the Mock API order', async () => {
    const { store, http } = setup();
    TestBed.tick();

    expect(store.loading()).toBe(true);
    const request = http.expectOne('/api/accounts?_page=1&_limit=10');
    request.flush([account(1, 'NAMEX Tech Solutions'), account(2, 'Alliance Healthcare Systems')]);
    await settle();

    expect(store.loading()).toBe(false);
    expect(store.failed()).toBe(false);
    expect(store.accounts().map((a) => a.name)).toEqual([
      'NAMEX Tech Solutions',
      'Alliance Healthcare Systems',
    ]);
  });

  it('AC-DASH-10 reports a failed load, and a reload fetches the first page again', async () => {
    const { store, http } = setup();
    TestBed.tick();
    http
      .expectOne('/api/accounts?_page=1&_limit=10')
      .flush('boom', { status: 500, statusText: 'Server Error' });
    await settle();

    expect(store.failed()).toBe(true);
    expect(store.accounts()).toEqual([]);

    store.reload();
    TestBed.tick();
    http.expectOne('/api/accounts?_page=1&_limit=10').flush([account(1, 'NAMEX Tech Solutions')]);
    await settle();

    expect(store.failed()).toBe(false);
    expect(store.accounts()).toHaveLength(1);
  });
});
