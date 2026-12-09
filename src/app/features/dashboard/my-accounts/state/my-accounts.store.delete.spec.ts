import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { BASE_PATH_DEFAULT } from '@api/index';
import type { Account } from '@api/index';
import { ReferenceDataService } from '@core/data/reference-data.service';
import { SKIP_ERROR_TOAST } from '@core/http/error-toast/error-toast.tokens';
import { RESOURCE_VERSION } from '@core/http/if-match/if-match.tokens';
import { ToastService } from '@shared/components/toast/toast.service';

import { MyAccountsStore } from './my-accounts.store';

function account(id: number, name: string, version = 1): Account {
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
    version,
  };
}

/** Lets the resource take in a response that was just flushed. */
async function settle(): Promise<void> {
  await TestBed.inject(ApplicationRef).whenStable();
}

function total(count: number) {
  return { headers: { 'X-Total-Count': String(count) } };
}

function pageUrl(page: number): string {
  return `/api/accounts?_page=${String(page)}&_limit=10`;
}

/** A store that has loaded its first page, with the effects it has on the rest of the app spied on. */
async function loaded(rows: readonly Account[], count = rows.length) {
  const show = vi.fn<ToastService['show']>().mockReturnValue(1);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: BASE_PATH_DEFAULT, useValue: '/api' },
      { provide: ToastService, useValue: { show } },
      MyAccountsStore,
    ],
  });
  const store = TestBed.inject(MyAccountsStore);
  const http = TestBed.inject(HttpTestingController);
  const reloadWorkQueue = vi.spyOn(TestBed.inject(ReferenceDataService), 'reloadWorkQueue');
  TestBed.tick();
  http.expectOne(pageUrl(1)).flush(rows, total(count));
  await settle();
  return { store, http, show, reloadWorkQueue };
}

describe('MyAccountsStore delete', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  it("AC-MANAGE-13 the row leaves at once and DELETE /accounts/:id is sent with the account's version, keeping the error toast", async () => {
    const { store, http } = await loaded([
      account(1, 'First'),
      account(2, 'Second', 7),
      account(3, 'Third'),
    ]);

    store.deleteAccount(2);

    expect(store.accounts().map((a) => a.name)).toEqual(['First', 'Third']);
    const request = http.expectOne('/api/accounts/2');
    expect(request.request.method).toBe('DELETE');
    expect(request.request.context.get(RESOURCE_VERSION)).toBe(7);
    expect(request.request.context.get(SKIP_ERROR_TOAST)).toBe(false);
    request.flush(null);
    TestBed.tick();
    http.expectOne(pageUrl(1)).flush([account(1, 'First'), account(3, 'Third')], total(2));
  });

  it('AC-MANAGE-13 on success the toast "Account deleted" shows and the current page is fetched again', async () => {
    const { store, http, show } = await loaded([account(1, 'First'), account(2, 'Second')]);

    store.deleteAccount(2);
    expect(show).not.toHaveBeenCalled();
    http.expectOne('/api/accounts/2').flush(null);
    await settle();

    expect(show).toHaveBeenCalledExactlyOnceWith('dashboard.myAccounts.deleted', 'success');
    TestBed.tick();
    http.expectOne(pageUrl(1)).flush([account(1, 'First'), account(4, 'Fourth')], total(2));
    await settle();
    expect(store.accounts().map((a) => a.name)).toEqual(['First', 'Fourth']);
  });

  it('AC-MANAGE-13 the row stays gone while the refetch is loading', async () => {
    const { store, http } = await loaded([account(1, 'First'), account(2, 'Second')]);

    store.deleteAccount(2);
    http.expectOne('/api/accounts/2').flush(null);
    await settle();
    TestBed.tick();
    const refetch = http.expectOne(pageUrl(1));

    expect(store.accounts().map((a) => a.name)).toEqual(['First']);
    refetch.flush([account(1, 'First')], total(1));
  });

  it('AC-MANAGE-13 deleting the last row of a page shows the previous page instead of an empty one', async () => {
    const { store, http } = await loaded([account(1, 'First')], 11);
    store.setPage(2);
    TestBed.tick();
    http.expectOne(pageUrl(2)).flush([account(11, 'Eleventh')], total(11));
    await settle();

    store.deleteAccount(11);
    expect(store.accounts()).toEqual([]);
    http.expectOne('/api/accounts/11').flush(null);
    await settle();

    expect(store.query().page).toBe(1);
    TestBed.tick();
    http.expectNone(pageUrl(2));
    http.expectOne(pageUrl(1)).flush([account(1, 'First')], total(10));
    await settle();
    expect(store.accounts().map((a) => a.name)).toEqual(['First']);
  });

  it('AC-MANAGE-13 when the request fails the row comes back where it was, with no toast and no refetch', async () => {
    const { store, http, show, reloadWorkQueue } = await loaded([
      account(1, 'First'),
      account(2, 'Second'),
      account(3, 'Third'),
    ]);

    store.deleteAccount(2);
    expect(store.accounts().map((a) => a.name)).toEqual(['First', 'Third']);
    http.expectOne('/api/accounts/2').flush('boom', { status: 500, statusText: 'Server Error' });
    await settle();

    expect(store.accounts().map((a) => a.name)).toEqual(['First', 'Second', 'Third']);
    expect(show).not.toHaveBeenCalled();
    expect(reloadWorkQueue).not.toHaveBeenCalled();
    TestBed.tick();
    http.expectNone(pageUrl(1));
  });

  it('AC-MANAGE-13 a failed delete leaves a row that was deleted meanwhile out', async () => {
    const { store, http } = await loaded([
      account(1, 'First'),
      account(2, 'Second'),
      account(3, 'Third'),
    ]);

    store.deleteAccount(1);
    store.deleteAccount(2);
    http.expectOne('/api/accounts/1').flush('boom', { status: 500, statusText: 'Server Error' });
    await settle();

    expect(store.accounts().map((a) => a.name)).toEqual(['First', 'Third']);
    http.expectOne('/api/accounts/2').flush(null);
    await settle();
    TestBed.tick();
    http.expectOne(pageUrl(1)).flush([account(1, 'First'), account(3, 'Third')], total(2));
  });

  it('AC-MANAGE-14 after a successful delete the shared work queue is fetched again, and not before', async () => {
    const { store, http, reloadWorkQueue } = await loaded([
      account(1, 'First'),
      account(2, 'Second'),
    ]);

    store.deleteAccount(2);
    expect(reloadWorkQueue).not.toHaveBeenCalled();
    http.expectOne('/api/accounts/2').flush(null);
    await settle();

    expect(reloadWorkQueue).toHaveBeenCalledOnce();
    TestBed.tick();
    http.expectOne(pageUrl(1)).flush([account(1, 'First')], total(1));
  });

  it('AC-MANAGE-13 an account that is not on the page is ignored', async () => {
    const { store, http } = await loaded([account(1, 'First')]);

    store.deleteAccount(99);

    http.expectNone('/api/accounts/99');
    expect(store.accounts()).toHaveLength(1);
  });
});
