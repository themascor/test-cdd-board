import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BehaviorSubject, map } from 'rxjs';

import { BASE_PATH_DEFAULT, type Account, type Recommendation } from '@api/index';
import { SKIP_ERROR_TOAST } from '@core/http/error-toast/error-toast.tokens';
import { RESOURCE_VERSION } from '@core/http/if-match/if-match.tokens';
import { ToastService } from '@shared/components/toast/toast.service';

import { MARITIME_LOGISTICS } from '../../data/account.fixture';
import { AccountStore } from '../../state/account.store';
import { ROUTE_ACCOUNT } from '../../state/account.tokens';
import { RecommendationsStore } from './recommendations.store';

const DISCOUNT: Recommendation = {
  id: 7,
  accountId: 3,
  title: 'Offer 5% premium discount in exchange for 3-year commitment',
  detail: 'Historical win rate increases 24% with multi-year commitments.',
  status: 'open',
  version: 2,
};

const RISK_CONTROL: Recommendation = {
  id: 8,
  accountId: 3,
  title: 'Propose risk control services for cargo handling procedures',
  detail: 'Can potentially reduce loss ratio by 15-20%.',
  status: 'open',
  version: 1,
};

async function setup() {
  const data = new BehaviorSubject<{ account: Account }>({ account: MARITIME_LOGISTICS });
  TestBed.configureTestingModule({
    providers: [
      AccountStore,
      RecommendationsStore,
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: BASE_PATH_DEFAULT, useValue: '/api' },
      { provide: ROUTE_ACCOUNT, useValue: data.pipe(map((value) => value.account)) },
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  const store = TestBed.inject(RecommendationsStore);
  TestBed.tick();
  http.expectOne('/api/recommendations?accountId=3').flush([DISCOUNT, RISK_CONTROL]);
  await vi.waitFor(() => {
    expect(store.items()).toHaveLength(2);
  });
  return { http, store, toasts: TestBed.inject(ToastService) };
}

describe('RecommendationsStore', () => {
  it('AC-ACCT-14 lists GET /recommendations?accountId= for the account', async () => {
    const { store } = await setup();

    expect(store.items()).toEqual([DISCOUNT, RISK_CONTROL]);
    expect(store.loading()).toBe(false);
    expect(store.failed()).toBe(false);
  });

  it('AC-ACCT-14 shows the item as applied at once, before the server answers', async () => {
    const { store, http } = await setup();

    store.apply(7);

    expect(store.items().map((item) => item.status)).toEqual(['applied', 'open']);
    http.expectOne('/api/recommendations/7');
  });

  it('AC-ACCT-14 sends PATCH /recommendations/:id with the status, the version and no error toast of its own', async () => {
    const { store, http } = await setup();

    store.apply(7);

    const request = http.expectOne('/api/recommendations/7').request;
    expect(request.method).toBe('PATCH');
    expect(request.body).toEqual({ status: 'applied' });
    expect(request.context.get(RESOURCE_VERSION)).toBe(2);
    expect(request.context.get(SKIP_ERROR_TOAST)).toBe(true);
  });

  it("AC-ACCT-14 keeps the item applied and takes the server's version when the change succeeds", async () => {
    const { store, http, toasts } = await setup();

    store.apply(7);
    http.expectOne('/api/recommendations/7').flush({ ...DISCOUNT, status: 'applied', version: 3 });

    expect(store.items()[0]).toEqual({ ...DISCOUNT, status: 'applied', version: 3 });
    expect(toasts.toasts()).toEqual([]);
  });

  it('AC-ACCT-14 puts the item back and shows an error toast when the change fails', async () => {
    const { store, http, toasts } = await setup();

    store.apply(7);
    http
      .expectOne('/api/recommendations/7')
      .flush({ error: 'boom' }, { status: 500, statusText: 'Server Error' });

    expect(store.items()).toEqual([DISCOUNT, RISK_CONTROL]);
    expect(toasts.toasts().map((toast) => toast.kind)).toEqual(['error']);
  });

  it('AC-ACCT-14 sends nothing for an item that is already applied or unknown', async () => {
    const { store, http } = await setup();

    store.apply(7);
    http.expectOne('/api/recommendations/7').flush({ ...DISCOUNT, status: 'applied', version: 3 });
    store.apply(7);
    store.apply(99);

    http.expectNone('/api/recommendations/7');
    http.expectNone('/api/recommendations/99');
  });

  it('AC-DATA-12 cancels a pending change and shows nothing when the store is destroyed', async () => {
    const { store, http, toasts } = await setup();

    store.apply(7);
    const request = http.expectOne('/api/recommendations/7');
    TestBed.resetTestingModule();

    expect(request.cancelled).toBe(true);
    expect(toasts.toasts()).toEqual([]);
  });
});
