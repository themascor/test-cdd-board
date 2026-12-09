import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { BASE_PATH_DEFAULT } from '@api/index';
import type { Account } from '@api/index';
import { ReferenceDataService } from '@core/data/reference-data.service';
import { SKIP_ERROR_TOAST } from '@core/http/error-toast/error-toast.tokens';
import { ToastService } from '@shared/components/toast/toast.service';

import type { AccountFormValue } from '../components/account-form/models/account-form.model';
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

/** What the form emits for an account with these changes to the one `account()` builds. */
function formValue(changes: Partial<AccountFormValue> = {}): AccountFormValue {
  return {
    name: 'Acme Corp',
    segment: 'Enterprise',
    status: 'Under review',
    line: 'Property',
    broker: 'Marsh',
    renewalDate: '2030-01-31',
    premium: 125000,
    ratedPremium: null,
    lossRatio: null,
    appetite: 'Cautious',
    triage: 42,
    winnability: 'Weak',
    address: { line1: '1 Main St', line2: 'Springfield' },
    accountNumber: '12345',
    underwriter: 'Dana Lee',
    stage: 'Submitted',
    ...changes,
  };
}

describe('MyAccountsStore save', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  describe('a new account', () => {
    it('AC-MANAGE-10 sends POST /accounts with the form value, keeping the error toast away', async () => {
      const { store, http } = await loaded([account(1, 'First')]);

      const saving = store.saveAccount(formValue(), null);

      const request = http.expectOne('/api/accounts');
      expect(request.request.method).toBe('POST');
      expect(request.request.body).toEqual(formValue());
      expect(request.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
      request.flush(
        { ...account(9, 'Acme Corp'), version: 1 },
        { status: 201, statusText: 'Created' },
      );
      await saving;
      TestBed.tick();
      http.expectOne(pageUrl(1)).flush([account(1, 'First')], total(1));
    });

    it('AC-MANAGE-10 on success the toast "Account added" shows, the current page is fetched again and the outcome is saved', async () => {
      const { store, http, show } = await loaded([account(1, 'First')]);

      const saving = store.saveAccount(formValue(), null);
      expect(show).not.toHaveBeenCalled();
      http
        .expectOne('/api/accounts')
        .flush(account(9, 'Acme Corp'), { status: 201, statusText: 'Created' });

      expect(await saving).toEqual({ kind: 'saved' });
      expect(show).toHaveBeenCalledExactlyOnceWith('dashboard.myAccounts.added', 'success');
      TestBed.tick();
      http.expectOne(pageUrl(1)).flush([account(1, 'First'), account(9, 'Acme Corp')], total(2));
      await settle();
      expect(store.accounts().map((a) => a.name)).toEqual(['First', 'Acme Corp']);
    });
  });
});
