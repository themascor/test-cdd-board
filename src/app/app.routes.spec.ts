import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  provideRouter,
  withComponentInputBinding,
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { provideTestTranslations } from '../testing';
import { BASE_PATH_DEFAULT } from './api/generated';
import { routes } from './app.routes';
import { AccountPage } from './features/account/components/account-page/account-page.component';
import { MARITIME_LOGISTICS } from './features/account/data/account.fixture';
import { DashboardPage } from './features/dashboard/components/dashboard-page/dashboard-page.component';
import { NotBuilt } from './shared/not-built/not-built';

/** The deepest route of the current navigation, where inherited `data` ends up. */
function deepestRoute(router: Router): ActivatedRouteSnapshot {
  let route = router.routerState.snapshot.root;
  while (route.firstChild) route = route.firstChild;
  return route;
}

const comingSoon = [
  ['brokers', 'brokers'],
  ['submissions', 'submissions'],
  ['organizations', 'organizations'],
  ['goals-rules', 'goalsRules'],
  ['admin', 'admin'],
] as const;

describe('app routes', () => {
  let harness: RouterTestingHarness;
  let router: Router;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideTestTranslations(),
        // The Dashboard page reads the Mock API, which no test of a route answers.
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BASE_PATH_DEFAULT, useValue: '/api' },
      ],
    });
    harness = await RouterTestingHarness.create();
    router = TestBed.inject(Router);
  });

  it('AC-ARCH-06 every route that renders a page is lazy-loaded', () => {
    const pages = routes.filter((route) => route.redirectTo === undefined);
    expect(pages.map((route) => route.path)).toEqual([
      'dashboard',
      'accounts/:id',
      ...comingSoon.map(([path]) => path),
    ]);
    for (const route of pages) {
      expect(route.component, `${route.path ?? ''} has no eager component`).toBeUndefined();
      expect(route.loadChildren ?? route.loadComponent, `${route.path ?? ''} is lazy`).toBeTypeOf(
        'function',
      );
    }
  });

  it('AC-ARCH-06 /dashboard and /accounts/:id load their feature', async () => {
    await harness.navigateByUrl('/dashboard', DashboardPage);

    // The account resolver (AC-ACCT-01) loads the account before the page activates.
    const navigation = harness.navigateByUrl('/accounts/3', AccountPage);
    const http = TestBed.inject(HttpTestingController);
    (await vi.waitFor(() => http.expectOne('/api/accounts/3'))).flush(MARITIME_LOGISTICS);
    await navigation;
    expect(deepestRoute(router).data['account']).toEqual(MARITIME_LOGISTICS);
    expect(deepestRoute(router).paramMap.get('id')).toBe('3');
  });

  it.each(comingSoon)(
    'AC-ARCH-06 /%s loads the coming-soon feature with data.section %s',
    async (path, section) => {
      await harness.navigateByUrl(`/${path}`, NotBuilt);
      const route = deepestRoute(router);
      expect(route.data['feature']).toBe('Coming soon');
      expect(route.data['section']).toBe(section);
    },
  );

  it("AC-SHELL-08 '' redirects to /dashboard", async () => {
    await harness.navigateByUrl('', DashboardPage);
    expect(router.url).toBe('/dashboard');
  });

  it('AC-SHELL-08 an unknown path redirects to /dashboard', async () => {
    await harness.navigateByUrl('/no/such/page', DashboardPage);
    expect(router.url).toBe('/dashboard');
  });
});
