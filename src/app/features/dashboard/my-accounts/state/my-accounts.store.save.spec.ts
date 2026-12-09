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

/** The row of the page with this id. */
function rowOf(rows: readonly Account[], id: number): Account {
  const row = rows.find((candidate) => candidate.id === id);
  if (!row) throw new Error(`no row ${String(id)}`);
  return row;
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
  describe('an account being edited', () => {
    it('AC-MANAGE-11 the row shows the change at once and PUT /accounts/:id is sent with the version, keeping the error toast away', async () => {
      const { store, http } = await loaded([account(1, 'First'), account(2, 'Second', 7)]);
      const editing = rowOf(store.accounts(), 2);

      void store.saveAccount(formValue({ name: 'Renamed', premium: 99000 }), editing);

      const row = store.accounts()[1];
      expect(row).toMatchObject({ id: 2, name: 'Renamed', premium: 99000, version: 7 });
      expect(store.accounts().map((a) => a.name)).toEqual(['First', 'Renamed']);
      const request = http.expectOne('/api/accounts/2');
      expect(request.request.method).toBe('PUT');
      expect(request.request.body).toEqual(formValue({ name: 'Renamed', premium: 99000 }));
      expect(request.request.context.get(RESOURCE_VERSION)).toBe(7);
      expect(request.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
      request.flush(account(2, 'Renamed', 8));
    });

    it('AC-MANAGE-11 on success the row takes the answer, the toast "Account updated" shows and the page is not fetched again', async () => {
      const { store, http, show } = await loaded([account(1, 'First'), account(2, 'Second', 7)]);
      const editing = rowOf(store.accounts(), 2);

      const saving = store.saveAccount(formValue({ name: 'Renamed' }), editing);
      expect(show).not.toHaveBeenCalled();
      http.expectOne('/api/accounts/2').flush({ ...account(2, 'Renamed', 8), triage: 77 });

      expect(await saving).toEqual({ kind: 'saved' });
      expect(show).toHaveBeenCalledExactlyOnceWith('dashboard.myAccounts.updated', 'success');
      expect(store.accounts()[1]).toMatchObject({ name: 'Renamed', version: 8, triage: 77 });
      TestBed.tick();
      http.expectNone(pageUrl(1));
    });

    it('AC-MANAGE-11 an account that is not on the page is saved without a row to change', async () => {
      const { store, http } = await loaded([account(1, 'First')]);

      const saving = store.saveAccount(formValue(), account(5, 'Elsewhere', 2));
      expect(store.accounts().map((a) => a.name)).toEqual(['First']);
      http.expectOne('/api/accounts/5').flush(account(5, 'Acme Corp', 3));

      expect(await saving).toEqual({ kind: 'saved' });
      expect(store.accounts().map((a) => a.name)).toEqual(['First']);
    });
  });
  describe('a save the server refuses', () => {
    const REFUSED = [
      ['409', 409, { error: 'Account number is in use' }, { kind: 'numberTaken' }],
      ['412', 412, { error: 'Version mismatch' }, { kind: 'changedElsewhere' }],
      [
        '400 with fields',
        400,
        { error: 'Some fields are invalid', fields: { premium: 'Premium must be whole dollars' } },
        { kind: 'invalid', fields: { premium: 'Premium must be whole dollars' } },
      ],
      ['400 without fields', 400, { error: 'Bad request' }, { kind: 'failed' }],
      ['500', 500, 'boom', { kind: 'failed' }],
    ] as const;

    it.each(REFUSED)(
      'AC-MANAGE-09 AC-MANAGE-10 a new account answered with %s ends as the matching outcome, with no toast and no refetch',
      async (_name, status, body, outcome) => {
        const { store, http, show, reloadWorkQueue } = await loaded([account(1, 'First')]);

        const saving = store.saveAccount(formValue(), null);
        http.expectOne('/api/accounts').flush(body, { status, statusText: 'Refused' });

        expect(await saving).toEqual(outcome);
        expect(show).not.toHaveBeenCalled();
        expect(reloadWorkQueue).not.toHaveBeenCalled();
        TestBed.tick();
        http.expectNone(pageUrl(1));
      },
    );

    it.each(REFUSED)(
      'AC-MANAGE-09 AC-MANAGE-11 an edit answered with %s ends as the matching outcome and the row goes back to what it was',
      async (_name, status, body, outcome) => {
        const { store, http, show } = await loaded([account(1, 'First'), account(2, 'Second', 7)]);
        const editing = rowOf(store.accounts(), 2);

        const saving = store.saveAccount(formValue({ name: 'Renamed' }), editing);
        expect(store.accounts().map((a) => a.name)).toEqual(['First', 'Renamed']);
        http.expectOne('/api/accounts/2').flush(body, { status, statusText: 'Refused' });

        expect(await saving).toEqual(outcome);
        expect(store.accounts()).toEqual([account(1, 'First'), account(2, 'Second', 7)]);
        expect(show).not.toHaveBeenCalled();
        TestBed.tick();
        http.expectNone(pageUrl(1));
      },
    );

    it('AC-MANAGE-11 a failed edit leaves rows that arrived meanwhile as they are', async () => {
      const { store, http } = await loaded([account(1, 'First'), account(2, 'Second', 7)]);
      const editing = rowOf(store.accounts(), 2);

      const saving = store.saveAccount(formValue({ name: 'Renamed' }), editing);
      store.reload();
      TestBed.tick();
      http.expectOne(pageUrl(1)).flush([account(1, 'First'), account(2, 'Newer', 8)], total(2));
      await settle();
      http.expectOne('/api/accounts/2').flush('boom', { status: 500, statusText: 'Server Error' });

      expect(await saving).toEqual({ kind: 'failed' });
      expect(store.accounts().map((a) => a.name)).toEqual(['First', 'Newer']);
    });
  });
});
