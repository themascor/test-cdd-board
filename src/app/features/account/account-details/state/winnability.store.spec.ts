import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BehaviorSubject, map } from 'rxjs';

import {
  BASE_PATH_DEFAULT,
  type Account,
  type Winnability,
  type WinnabilityScore,
} from '@api/index';

import { MARITIME_LOGISTICS } from '../../data/account.fixture';
import { AccountStore } from '../../state/account.store';
import { ROUTE_ACCOUNT } from '../../state/account.tokens';
import { WinnabilityStore } from './winnability.store';

const GREENFIELD: Account = { ...MARITIME_LOGISTICS, id: 4, name: 'GreenField Energy Ltd' };

const WINNABILITY: Winnability = {
  id: 3,
  score: 82,
  level: 'Very Strong',
  position: { yourScore: 82, marketAvg: 68, topCompetitor: 88 },
  increasing: [{ factor: 'Brokers relationship', impact: 28 }],
  decreasing: [{ factor: 'Premium pricing', impact: -24 }],
};

function score(id: number, date: string, value: number): WinnabilityScore {
  return { id, accountId: 3, date, score: value };
}

function setup() {
  const data = new BehaviorSubject<{ account: Account }>({ account: MARITIME_LOGISTICS });
  TestBed.configureTestingModule({
    providers: [
      AccountStore,
      WinnabilityStore,
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: BASE_PATH_DEFAULT, useValue: '/api' },
      { provide: ROUTE_ACCOUNT, useValue: data.pipe(map((value) => value.account)) },
    ],
  });
  return {
    data,
    http: TestBed.inject(HttpTestingController),
    store: TestBed.inject(WinnabilityStore),
  };
}

describe('WinnabilityStore', () => {
  it('AC-ACCT-12 loads GET /winnability/:accountId and GET /winnabilityScores?accountId= for the account', async () => {
    const { store, http } = setup();
    TestBed.tick();

    const winnability = http.expectOne('/api/winnability/3');
    const scores = http.expectOne('/api/winnabilityScores?accountId=3');
    expect(winnability.request.method).toBe('GET');
    expect(scores.request.method).toBe('GET');
    expect(store.loading()).toBe(true);
    winnability.flush(WINNABILITY);
    scores.flush([]);

    await vi.waitFor(() => {
      expect(store.winnability()).toEqual(WINNABILITY);
    });
    expect(store.loading()).toBe(false);
    expect(store.failed()).toBe(false);
  });

  it('AC-ACCT-12 has no winnability before it loads', () => {
    const { store } = setup();

    expect(store.winnability()).toBeUndefined();
    expect(store.monthlyMeans()).toEqual([]);
  });

  it('AC-ACCT-12 AC-STATE-02 derives one mean per month from the scores, oldest month first, whatever order they arrive in', async () => {
    const { store, http } = setup();
    TestBed.tick();
    http.expectOne('/api/winnability/3').flush(WINNABILITY);
    http
      .expectOne('/api/winnabilityScores?accountId=3')
      .flush([
        score(4, '2026-12-05', 83),
        score(1, '2026-11-05', 79),
        score(3, '2026-12-01', 81),
        score(2, '2026-11-20', 80),
        score(5, '2026-10-05', 78),
      ]);

    await vi.waitFor(() => {
      expect(store.monthlyMeans()).toEqual([
        { month: '2026-10', mean: 78 },
        { month: '2026-11', mean: 79.5 },
        { month: '2026-12', mean: 82 },
      ]);
    });
  });

  it('AC-ACCT-12 loads the other account when the route changes', async () => {
    const { store, data, http } = setup();
    TestBed.tick();
    http.expectOne('/api/winnability/3').flush(WINNABILITY);
    http.expectOne('/api/winnabilityScores?accountId=3').flush([]);
    await vi.waitFor(() => {
      expect(store.winnability()).toBeDefined();
    });

    data.next({ account: GREENFIELD });
    TestBed.tick();

    http.expectOne('/api/winnability/4').flush({ ...WINNABILITY, id: 4, score: 70 });
    http.expectOne('/api/winnabilityScores?accountId=4').flush([]);
    await vi.waitFor(() => {
      expect(store.winnability()?.score).toBe(70);
    });
  });

  it('AC-ACCT-12 reports a failed request and loads both again on reload', async () => {
    const { store, http } = setup();
    TestBed.tick();
    http.expectOne('/api/winnability/3').flush({}, { status: 500, statusText: 'Server Error' });
    http.expectOne('/api/winnabilityScores?accountId=3').flush([]);
    await vi.waitFor(() => {
      expect(store.failed()).toBe(true);
    });

    store.reload();
    TestBed.tick();
    http.expectOne('/api/winnability/3').flush(WINNABILITY);
    http.expectOne('/api/winnabilityScores?accountId=3').flush([]);

    await vi.waitFor(() => {
      expect(store.winnability()).toEqual(WINNABILITY);
    });
    expect(store.failed()).toBe(false);
  });
});
