import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  provideRouter,
  withComponentInputBinding,
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { provideTestTranslations } from '../testing';
import { routes } from './app.routes';
import { ComingSoonComponent } from './features/coming-soon/components/coming-soon/coming-soon.component';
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
      providers: [provideRouter(routes, withComponentInputBinding()), provideTestTranslations()],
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
    await harness.navigateByUrl('/dashboard', NotBuilt);
    expect(deepestRoute(router).data['feature']).toBe('Dashboard');

    await harness.navigateByUrl('/accounts/3', NotBuilt);
    expect(deepestRoute(router).data['feature']).toBe('Account');
    expect(deepestRoute(router).paramMap.get('id')).toBe('3');
  });

  it.each(comingSoon)(
    'AC-ARCH-06 /%s loads the coming-soon feature with data.section %s',
    async (path, section) => {
      await harness.navigateByUrl(`/${path}`, ComingSoonComponent);
      expect(deepestRoute(router).data['section']).toBe(section);
    },
  );

  it("AC-SHELL-08 '' redirects to /dashboard", async () => {
    await harness.navigateByUrl('', NotBuilt);
    expect(router.url).toBe('/dashboard');
  });

  it('AC-SHELL-08 an unknown path redirects to /dashboard', async () => {
    await harness.navigateByUrl('/no/such/page', NotBuilt);
    expect(router.url).toBe('/dashboard');
  });
});
