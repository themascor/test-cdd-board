import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import {
  ApplicationRef,
  DestroyRef,
  EnvironmentInjector,
  createEnvironmentInjector,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { BASE_PATH_DEFAULT } from '@api/index';
import type { Account } from '@api/index';

import { MyAccountsStore } from './my-accounts.store';

function account(id: number, name: string, overrides: Partial<Account> = {}): Account {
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
    version: 1,
    ...overrides,
  };
}

/** Lets the resource take in a response that was just flushed. */
async function settle(): Promise<void> {
  await TestBed.inject(ApplicationRef).whenStable();
}

function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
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

/** The accounts requests, whatever their query params, that are still open. */
function listRequests(http: HttpTestingController) {
  return http.match((request) => request.url === '/api/accounts');
}

/** Expects exactly one accounts request with exactly these query params. */
function expectList(http: HttpTestingController, params: Record<string, string>) {
  const request = http.expectOne((r) => r.url === '/api/accounts');
  const actual: Record<string, string> = {};
  for (const key of request.request.params.keys()) {
    actual[key] = request.request.params.get(key) ?? '';
  }
  expect(actual).toEqual({ _page: '1', _limit: '10', ...params });
  return request;
}

describe('MyAccountsStore query', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  it('AC-DASH-12 AC-PERF-04 a search term refetches with q, and clearing it drops q', async () => {
    const { store, http } = setup();
    TestBed.tick();
    expectList(http, {}).flush([]);
    await settle();

    store.setSearch('nam');
    TestBed.tick();
    expectList(http, { q: 'nam' }).flush([account(1, 'NAMEX Tech Solutions')]);
    await settle();
    expect(store.accounts().map((a) => a.name)).toEqual(['NAMEX Tech Solutions']);

    store.setSearch('');
    TestBed.tick();
    expectList(http, {}).flush([]);
  });

  it('AC-DASH-13 AC-PERF-04 a status and an appetite choice refetch with status and appetite, and "All" drops them', async () => {
    const { store, http } = setup();
    TestBed.tick();
    expectList(http, {}).flush([]);
    await settle();

    store.setStatus('Under review');
    TestBed.tick();
    expectList(http, { status: 'Under review' }).flush([]);
    await settle();

    store.setAppetite('High');
    TestBed.tick();
    expectList(http, { status: 'Under review', appetite: 'High' }).flush([]);
    await settle();

    store.setStatus(null);
    store.setAppetite(null);
    TestBed.tick();
    expectList(http, {}).flush([]);
  });

  it('AC-DASH-14 AC-PERF-04 a sort choice refetches with _sort and _order, and keeps the filters', async () => {
    const { store, http } = setup();
    TestBed.tick();
    expectList(http, {}).flush([]);
    await settle();

    store.setStatus('Active');
    store.setSort('lossRatio', 'desc');
    TestBed.tick();
    expectList(http, { status: 'Active', _sort: 'lossRatio', _order: 'desc' }).flush([]);
  });

  it('AC-DATA-10 AC-DASH-12 a new query cancels the request in flight and only the latest response is rendered', async () => {
    const { store, http } = setup();
    TestBed.tick();
    expectList(http, {}).flush([account(1, 'Before')]);
    await settle();

    store.setSearch('a');
    TestBed.tick();
    const first = expectList(http, { q: 'a' });
    store.setSearch('ab');
    TestBed.tick();
    const second = expectList(http, { q: 'ab' });

    expect(first.cancelled).toBe(true);
    expect(second.cancelled).toBe(false);
    expect(store.loading()).toBe(true);
    // The previous query's accounts stay until the latest response replaces them.
    expect(store.accounts().map((a) => a.name)).toEqual(['Before']);
    second.flush([account(2, 'Latest')]);
    await settle();

    expect(store.loading()).toBe(false);
    expect(store.accounts().map((a) => a.name)).toEqual(['Latest']);
    expect(listRequests(http)).toHaveLength(0);
  });

  it('asking for the query it already has makes no new request', async () => {
    const { store, http } = setup();
    TestBed.tick();
    expectList(http, {}).flush([]);
    await settle();
    store.setSearch('nam');
    store.setStatus('Active');
    store.setAppetite('High');
    store.setSort('premium', 'desc');
    TestBed.tick();
    expectList(http, {
      q: 'nam',
      status: 'Active',
      appetite: 'High',
      _sort: 'premium',
      _order: 'desc',
    }).flush([]);
    await settle();

    store.setSearch('nam');
    store.setStatus('Active');
    store.setAppetite('High');
    store.setSort('premium', 'desc');
    TestBed.tick();

    expect(listRequests(http)).toHaveLength(0);
  });

  it('knows the first response has arrived, even when it is empty, and stays sure while the next query loads', async () => {
    const { store, http } = setup();
    TestBed.tick();
    expect(store.hasLoaded()).toBe(false);

    expectList(http, {}).flush([]);
    await settle();
    expect(store.hasLoaded()).toBe(true);

    store.setSearch('zzz');
    TestBed.tick();
    expect(store.loading()).toBe(true);
    expect(store.hasLoaded()).toBe(true);
    expectList(http, { q: 'zzz' }).flush([]);
  });

  it('a failed first load has loaded too, so a retry keeps the table area as it is', async () => {
    const { store, http } = setup();
    TestBed.tick();
    expectList(http, {}).flush('boom', { status: 500, statusText: 'Server Error' });
    await settle();

    expect(store.hasLoaded()).toBe(true);
  });
});

/** Expects exactly one accounts request, whatever its query params, and returns it. */
function expectAnyList(http: HttpTestingController) {
  return http.expectOne((r) => r.url === '/api/accounts');
}

/** The accounts the Mock API would send for a page of a total, with its `X-Total-Count`. */
function pageOf(total: number) {
  return { headers: { 'X-Total-Count': String(total) } };
}

describe('MyAccountsStore paging', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  it('AC-DASH-16 the page count comes from the X-Total-Count header, 10 accounts to a page', async () => {
    const { store, http } = setup();
    TestBed.tick();
    expect(store.pageCount()).toBe(1);

    expectAnyList(http).flush([account(1, 'First')], pageOf(23));
    await settle();

    expect(store.pageCount()).toBe(3);
    expect(store.query().page).toBe(1);
  });

  it('AC-DASH-16 an empty list has one page', async () => {
    const { store, http } = setup();
    TestBed.tick();
    expectAnyList(http).flush([], pageOf(0));
    await settle();

    expect(store.pageCount()).toBe(1);
  });

  it('AC-DASH-16 a response without X-Total-Count counts the accounts it holds', async () => {
    const { store, http } = setup();
    TestBed.tick();
    expectAnyList(http).flush([account(1, 'Only')]);
    await settle();

    expect(store.pageCount()).toBe(1);
    expect(store.accounts()).toHaveLength(1);
  });

  it('AC-DASH-16 choosing a page fetches it with _page and keeps the page count while it loads', async () => {
    const { store, http } = setup();
    TestBed.tick();
    expectList(http, {}).flush([account(1, 'First')], pageOf(23));
    await settle();

    store.setPage(2);
    TestBed.tick();
    const request = http.expectOne((r) => r.url === '/api/accounts');
    expect(request.request.params.get('_page')).toBe('2');
    expect(store.query().page).toBe(2);
    expect(store.pageCount()).toBe(3);
    request.flush([account(11, 'Eleventh')], pageOf(23));
    await settle();

    expect(store.accounts().map((a) => a.name)).toEqual(['Eleventh']);
  });

  it('AC-DASH-17 a search, a filter or a sort change resets the page to 1', async () => {
    const { store, http } = setup();
    TestBed.tick();
    expectList(http, {}).flush([], pageOf(55));
    await settle();

    store.setPage(4);
    TestBed.tick();
    expectAnyList(http).flush([], pageOf(55));
    await settle();
    store.setSearch('a');
    expect(store.query().page).toBe(1);

    TestBed.tick();
    expectAnyList(http).flush([], pageOf(55));
    await settle();
    store.setPage(3);
    store.setStatus('Active');
    expect(store.query().page).toBe(1);

    TestBed.tick();
    expectAnyList(http).flush([], pageOf(55));
    await settle();
    store.setPage(3);
    store.setAppetite('High');
    expect(store.query().page).toBe(1);

    TestBed.tick();
    expectAnyList(http).flush([], pageOf(55));
    await settle();
    store.setPage(3);
    store.setSort('premium', 'asc');
    expect(store.query().page).toBe(1);

    TestBed.tick();
    expectAnyList(http).flush([], pageOf(55));
  });

  it('AC-DASH-16 a page past the last one is replaced by the last page', async () => {
    const { store, http } = setup();
    TestBed.tick();
    expectList(http, {}).flush([], pageOf(23));
    await settle();

    store.setPage(9);
    TestBed.tick();
    expectAnyList(http).flush([], pageOf(23));
    await settle();

    expect(store.query().page).toBe(3);
    TestBed.tick();
    const request = expectAnyList(http);
    expect(request.request.params.get('_page')).toBe('3');
    request.flush([account(21, 'Last')], pageOf(23));
    await settle();
    expect(store.accounts()).toHaveLength(1);
  });
});

describe('MyAccountsStore grouping', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  const rows = [
    account(1, 'One', { status: 'Under review', appetite: 'Cautious' }),
    account(2, 'Two', { status: 'Active', appetite: 'High' }),
    account(3, 'Three', { status: 'Under review', appetite: 'High' }),
    account(4, 'Four', { status: 'Active', appetite: 'Cautious' }),
  ];

  async function loaded(accounts: readonly Account[] = rows) {
    const view = setup();
    TestBed.tick();
    expectAnyList(view.http).flush([...accounts], pageOf(accounts.length));
    await settle();
    return view;
  }

  /** The groups as `value: names`, to compare in one line. */
  function shape(store: ReturnType<typeof setup>['store']) {
    return store.groups().map((group) => [group.value, group.accounts.map((a) => a.name)]);
  }

  it('AC-DASH-15 without a grouping the rows are one group without a value, in the order they came', async () => {
    const { store } = await loaded();

    expect(store.query().group).toBe('none');
    expect(shape(store)).toEqual([[null, ['One', 'Two', 'Three', 'Four']]]);
  });

  it('AC-DASH-15 there are no groups while there are no rows', async () => {
    const { store } = await loaded([]);

    expect(store.groups()).toEqual([]);
  });

  it('AC-DASH-15 grouping by status puts each status under its own group, Active first', async () => {
    const { store } = await loaded();

    store.setGroup('status');

    expect(shape(store)).toEqual([
      ['Active', ['Two', 'Four']],
      ['Under review', ['One', 'Three']],
    ]);
  });

  it('AC-DASH-15 grouping by appetite orders the groups High, Medium, Cautious and leaves out the empty ones', async () => {
    const { store } = await loaded();

    store.setGroup('appetite');

    expect(shape(store)).toEqual([
      ['High', ['Two', 'Three']],
      ['Cautious', ['One', 'Four']],
    ]);
  });

  it('AC-DASH-15 grouping works over the rows shown, so it asks the Mock API for nothing and keeps the page', async () => {
    const { store, http } = await loaded();
    store.setPage(1);

    store.setGroup('status');
    TestBed.tick();
    store.setGroup('none');
    TestBed.tick();

    expect(http.match((r) => r.url === '/api/accounts')).toHaveLength(0);
    expect(store.query().page).toBe(1);
  });

  it('AC-DASH-15 a status the data adds beyond the filters still gets a group, after the known ones', async () => {
    const { store } = await loaded([
      account(1, 'One', { status: 'Dormant' }),
      account(2, 'Two', { status: 'Active' }),
    ]);

    store.setGroup('status');

    expect(shape(store)).toEqual([
      ['Active', ['Two']],
      ['Dormant', ['One']],
    ]);
  });
});

/** A store over a router that is already at an address, as it is when the page is reloaded. */
async function setupAt(url: string) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: BASE_PATH_DEFAULT, useValue: '/api' },
      MyAccountsStore,
    ],
  });
  const router = TestBed.inject(Router);
  await router.navigateByUrl(url);
  return {
    router,
    store: TestBed.inject(MyAccountsStore),
    http: TestBed.inject(HttpTestingController),
  };
}

/** The query params of the router's address, as a plain object. */
function queryParamsOf(router: Router): Record<string, unknown> {
  return { ...router.parseUrl(router.url).queryParams };
}

describe('MyAccountsStore query params', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  it('AC-DASH-17 restores all seven query params on load, and fetches with them', async () => {
    const { store, http } = await setupAt(
      '/?q=nam&status=Under%20review&appetite=High&sort=premium&order=desc&group=status&page=2',
    );
    TestBed.tick();

    expect(store.query()).toEqual({
      q: 'nam',
      status: 'Under review',
      appetite: 'High',
      sort: { field: 'premium', order: 'desc' },
      group: 'status',
      page: 2,
    });
    expectList(http, {
      _page: '2',
      q: 'nam',
      status: 'Under review',
      appetite: 'High',
      _sort: 'premium',
      _order: 'desc',
    }).flush([], pageOf(30));
  });

  it('AC-DASH-17 ignores a query param it cannot read and uses the default instead', async () => {
    const { store, http } = await setupAt(
      '/?status=Bogus&appetite=Low&sort=nope&order=desc&group=colour&page=0',
    );
    TestBed.tick();

    expect(store.query()).toEqual({
      q: '',
      status: null,
      appetite: null,
      sort: null,
      group: 'none',
      page: 1,
    });
    expectList(http, {}).flush([]);
  });

  it('AC-DASH-17 a sort without an order is ascending, and an order without a sort is nothing', async () => {
    const first = await setupAt('/?sort=name');
    TestBed.tick();
    expect(first.store.query().sort).toEqual({ field: 'name', order: 'asc' });
    expectList(first.http, { _sort: 'name', _order: 'asc' }).flush([]);
    await settle();

    TestBed.resetTestingModule();
    const second = await setupAt('/?order=desc');
    TestBed.tick();
    expect(second.store.query().sort).toBeNull();
    expectList(second.http, {}).flush([]);
  });

  it('AC-DASH-17 writes every change to the query params, and leaves out what is at its default', async () => {
    const { store, router, http } = await setupAt('/');
    TestBed.tick();
    expectList(http, {}).flush([], pageOf(55));
    await settle();
    expect(queryParamsOf(router)).toEqual({});

    store.setSearch('nam');
    store.setStatus('Active');
    store.setAppetite('Cautious');
    store.setSort('lossRatio', 'asc');
    store.setGroup('appetite');
    TestBed.tick();
    expectAnyList(http).flush([], pageOf(55));
    await settle();
    expect(queryParamsOf(router)).toEqual({
      q: 'nam',
      status: 'Active',
      appetite: 'Cautious',
      sort: 'lossRatio',
      order: 'asc',
      group: 'appetite',
    });

    store.setPage(3);
    TestBed.tick();
    expectAnyList(http).flush([], pageOf(55));
    await settle();
    expect(queryParamsOf(router)['page']).toBe('3');

    store.setSearch('');
    store.setStatus(null);
    store.setAppetite(null);
    store.setGroup('none');
    TestBed.tick();
    await settle();
    expect(queryParamsOf(router)).toEqual({ sort: 'lossRatio', order: 'asc' });
    expectAnyList(http).flush([], pageOf(55));
  });

  it('AC-DASH-17 follows the address while the card stays on screen: a new q and page refetch', async () => {
    const { store, router, http } = await setupAt('/?status=Active');
    TestBed.tick();
    expectList(http, { status: 'Active' }).flush([], pageOf(30));
    await settle();

    await router.navigateByUrl('/?q=x&page=2');
    TestBed.tick();

    expect(store.query()).toEqual({
      q: 'x',
      status: null,
      appetite: null,
      sort: null,
      group: 'none',
      page: 2,
    });
    expectList(http, { _page: '2', q: 'x' }).flush([account(11, 'Found')], pageOf(30));
    await settle();
    expect(store.accounts().map((a) => a.name)).toEqual(['Found']);
  });

  it('AC-DASH-17 an address that drops the params, such as the Accounts tab link, shows the unfiltered first page', async () => {
    const { store, router, http } = await setupAt('/?page=2&group=status');
    TestBed.tick();
    expectList(http, { _page: '2' }).flush([], pageOf(30));
    await settle();

    await router.navigateByUrl('/#my-accounts');
    TestBed.tick();

    expect(store.query().page).toBe(1);
    expect(store.query().group).toBe('none');
    expectList(http, {}).flush([], pageOf(30));
  });

  it('AC-DASH-17 its own writes to the address do not restart the query', async () => {
    const { store, http } = await setupAt('/');
    TestBed.tick();
    expectList(http, {}).flush([], pageOf(30));
    await settle();

    store.setSearch('a');
    TestBed.tick();
    store.setSearch('ab');
    TestBed.tick();
    await settle();

    expect(store.query().q).toBe('ab');
    const open = http.match((r) => r.url === '/api/accounts').filter((r) => !r.cancelled);
    expect(open).toHaveLength(1);
    expect(open[0]?.request.params.get('q')).toBe('ab');
    open[0]?.flush([], pageOf(0));
  });

  it('AC-DASH-17 a filter change resets page in the address too', async () => {
    const { store, router, http } = await setupAt('/?page=3');
    TestBed.tick();
    expectList(http, { _page: '3' }).flush([], pageOf(55));
    await settle();
    expect(queryParamsOf(router)['page']).toBe('3');

    store.setStatus('Active');
    TestBed.tick();
    await settle();

    expect(queryParamsOf(router)).toEqual({ status: 'Active' });
    expectAnyList(http).flush([], pageOf(15));
  });

  it('AC-DASH-17 keeps the #my-accounts fragment the Accounts tab links to (AD-16)', async () => {
    const { store, router, http } = await setupAt('/#my-accounts');
    TestBed.tick();
    expectList(http, {}).flush([]);
    await settle();

    store.setSearch('nam');
    TestBed.tick();
    await settle();

    expect(router.url).toBe('/?q=nam#my-accounts');
    expectAnyList(http).flush([]);
  });

  it('AC-DASH-17 keeps the query params of other cards, such as the work queue tab', async () => {
    const { store, router, http } = await setupAt('/?wq=pending');
    TestBed.tick();
    expectList(http, {}).flush([]);
    await settle();

    store.setSearch('nam');
    TestBed.tick();
    await settle();

    expect(queryParamsOf(router)).toEqual({ wq: 'pending', q: 'nam' });
    expectAnyList(http).flush([]);
  });
});

describe('MyAccountsStore clearing', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  it('AC-DASH-20 clearing the filters resets search, status, appetite and page, and keeps sort and grouping', async () => {
    const { store, http } = setup();
    TestBed.tick();
    expectList(http, {}).flush([], pageOf(30));
    await settle();
    store.setSearch('zzz');
    store.setStatus('Active');
    store.setAppetite('High');
    store.setSort('premium', 'desc');
    store.setGroup('status');
    store.setPage(2);
    TestBed.tick();
    expectAnyList(http).flush([], pageOf(30));
    await settle();

    store.clearFilters();
    TestBed.tick();

    expect(store.query()).toEqual({
      q: '',
      status: null,
      appetite: null,
      sort: { field: 'premium', order: 'desc' },
      group: 'status',
      page: 1,
    });
    expectList(http, { _sort: 'premium', _order: 'desc' }).flush([account(1, 'Back')], pageOf(1));
  });
});

describe('MyAccountsStore following the address', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  /** A card that follows the address until the returned injector is destroyed. */
  function showCard(store: MyAccountsStore): EnvironmentInjector {
    const card = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
    store.followAddress(card.get(DestroyRef));
    return card;
  }

  it('AC-DASH-17 stops reading and writing the address once the card is gone, and takes the address again when a card returns', async () => {
    const { store, router, http } = await setupAt('/?page=2');
    TestBed.tick();
    expectList(http, { _page: '2' }).flush([], pageOf(30));
    await settle();
    showCard(store).destroy();

    // A navigation to another page of the app, which holds other params.
    await router.navigateByUrl('/?q=nam');
    TestBed.tick();
    await settle();

    expect(store.query().page).toBe(2);
    expect(store.query().q).toBe('');
    expect(queryParamsOf(router)).toEqual({ q: 'nam' });

    showCard(store);
    TestBed.tick();
    expect(store.query().q).toBe('nam');
    expect(store.query().page).toBe(1);
    expectList(http, { q: 'nam' }).flush([], pageOf(1));
    await settle();
  });

  it('AC-DASH-17 a card that comes first keeps the query the address holds, without a second request', async () => {
    const { store, http } = await setupAt('/?status=Active');
    TestBed.tick();

    showCard(store);
    TestBed.tick();

    expect(store.query().status).toBe('Active');
    expectList(http, { status: 'Active' }).flush([], pageOf(1));
    await settle();
  });
});
