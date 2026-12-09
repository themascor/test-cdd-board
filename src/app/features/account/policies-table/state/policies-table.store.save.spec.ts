import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';

import { BASE_PATH_DEFAULT, type Account, type Policy } from '@api/index';
import { SKIP_ERROR_TOAST } from '@core/http/error-toast/error-toast.tokens';
import { RESOURCE_VERSION } from '@core/http/if-match/if-match.tokens';
import { ToastService } from '@shared/components/toast/toast.service';
import { provideTestTranslations } from '@testing/index';

import {
  DESIGN_POLICIES,
  MARINE_CARGO_POLICY,
  MARITIME_LOGISTICS,
} from '../../data/account.fixture';
import { AccountStore } from '../../state/account.store';
import type { PolicyFormValue } from '../components/policy-form/models/policy-form.model';
import { PoliciesTableStore } from './policies-table.store';

const POLICIES_URL = '/api/policies?accountId=3';

/** What the policy form emits for a new policy of Maritime Logistics Corp. */
const NEW_VALUE: PolicyFormValue = {
  policyNo: 'PL-2026-0001',
  lob: 'Property',
  status: 'Active',
  effective: null,
  expiration: null,
  premium: 50000,
  expiringPremium: 40000,
  expiringTech: 0,
  renewalToTech: 0,
  renewalTech: 0,
  lossRatio: 30,
};

/** The policy the server answers a create with. */
const CREATED: Policy = { ...NEW_VALUE, accountId: 3, id: 9, version: 1 };

async function settle(): Promise<void> {
  await TestBed.inject(ApplicationRef).whenStable();
}

/** The store with the design's four policies loaded. */
async function setupLoaded() {
  const account = signal<Account>(MARITIME_LOGISTICS);
  TestBed.configureTestingModule({
    providers: [
      { provide: AccountStore, useValue: { account } },
      PoliciesTableStore,
      provideTestTranslations(),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: BASE_PATH_DEFAULT, useValue: '/api' },
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  const store = TestBed.inject(PoliciesTableStore);
  TestBed.tick();
  http.expectOne(POLICIES_URL).flush(DESIGN_POLICIES);
  await settle();
  const translate = TestBed.inject(TranslateService);
  const toasts = TestBed.inject(ToastService);
  /** The toasts on screen as the person reads them, with their kind. */
  const shown = () =>
    toasts.toasts().map((toast) => [translate.instant(toast.messageKey) as string, toast.kind]);
  return { http, store, shown };
}

describe('PoliciesTableStore save', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  it('AC-POL-07 AC-ACCT-21 shows a new policy and the totals at once, then POSTs it and keeps the server’s policy', async () => {
    const { store, http } = await setupLoaded();

    const saving = store.save(NEW_VALUE, null);

    // Before the server has answered, the table and its TOTAL row already hold the policy.
    expect(store.rows()).toHaveLength(5);
    expect(store.rows()[4]).toMatchObject({ policyNo: 'PL-2026-0001', premium: 50000 });
    expect(store.totals()).toMatchObject({ count: 5, premium: 1200000 });
    const request = http.expectOne('/api/policies');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ ...NEW_VALUE, accountId: 3 });
    expect(request.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
    request.flush(CREATED, { status: 201, statusText: 'Created' });

    await expect(saving).resolves.toBe('saved');
    expect(store.rows().map((row) => row.id)).toEqual([1, 2, 3, 4, 9]);
    expect(store.totals()).toMatchObject({ count: 5, premium: 1200000 });
  });

  it('AC-POL-07 AC-POL-08 AC-ACCT-21 shows an edit and the totals at once, then PUTs it with the policy’s version', async () => {
    const { store, http } = await setupLoaded();
    const editing = MARINE_CARGO_POLICY;
    const changes = { ...NEW_VALUE, policyNo: editing.policyNo, premium: 700000 };

    const saving = store.save(changes, editing);

    expect(store.rows()).toHaveLength(4);
    expect(store.rows()[0]).toMatchObject({ id: 1, premium: 700000 });
    expect(store.totals().premium).toBe(1225000);
    const request = http.expectOne('/api/policies/1');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ ...changes, accountId: 3 });
    expect(request.request.context.get(RESOURCE_VERSION)).toBe(editing.version);
    expect(request.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
    request.flush({ ...changes, accountId: 3, id: 1, version: editing.version });

    await expect(saving).resolves.toBe('saved');
    expect(store.rows().map((row) => row.id)).toEqual([1, 2, 3, 4]);
    expect(store.rows()[0]?.premium).toBe(700000);
  });

  describe('when the save fails', () => {
    it('AC-POL-07 AC-POL-08 a 409 takes the new policy back out, marks the number as taken and shows no toast', async () => {
      const { store, http, shown } = await setupLoaded();

      const saving = store.save(NEW_VALUE, null);
      expect(store.rows()).toHaveLength(5);
      http
        .expectOne('/api/policies')
        .flush({ error: 'policyNo taken' }, { status: 409, statusText: 'Conflict' });

      await expect(saving).resolves.toBe('numberTaken');
      expect(store.rows().map((row) => row.id)).toEqual([1, 2, 3, 4]);
      expect(store.totals()).toMatchObject({ count: 4, premium: 1150000 });
      expect(shown()).toEqual([]);
    });

    it('AC-POL-08 a 412 puts the edited policy back and shows "This policy was changed elsewhere"', async () => {
      const { store, http, shown } = await setupLoaded();

      const saving = store.save(
        { ...NEW_VALUE, policyNo: '17030212', premium: 700000 },
        MARINE_CARGO_POLICY,
      );
      expect(store.rows()[0]?.premium).toBe(700000);
      http
        .expectOne('/api/policies/1')
        .flush({ error: 'stale' }, { status: 412, statusText: 'Precondition Failed' });

      await expect(saving).resolves.toBe('changedElsewhere');
      expect(store.rows()[0]).toMatchObject({ id: 1, premium: 625000, policyNo: '17030212' });
      expect(store.totals().premium).toBe(1150000);
      expect(shown()).toEqual([
        ['This policy was changed elsewhere. Reload to see the latest.', 'error'],
      ]);
    });

    it('AC-POL-07 a server error puts the rows back and shows the server error toast', async () => {
      const { store, http, shown } = await setupLoaded();

      const saving = store.save(NEW_VALUE, null);
      http.expectOne('/api/policies').flush('boom', { status: 500, statusText: 'Server Error' });

      await expect(saving).resolves.toBe('failed');
      expect(store.rows()).toHaveLength(4);
      expect(shown()).toEqual([['Something went wrong. Try again.', 'error']]);
    });

    it('AC-POL-07 an unreachable server puts the rows back and shows the connection toast', async () => {
      const { store, http, shown } = await setupLoaded();

      const saving = store.save(NEW_VALUE, null);
      http.expectOne('/api/policies').error(new ProgressEvent('error'), { status: 0 });

      await expect(saving).resolves.toBe('failed');
      expect(store.rows()).toHaveLength(4);
      expect(shown()).toEqual([["Can't reach the server. Check your connection.", 'error']]);
    });
  });
});
