import { Component } from '@angular/core';

import type { RouteNode } from './models/page-transition.model';
import { onPageTransitionCreated } from './page-transition';

@Component({ template: '' })
class DashboardPageStub {}

@Component({ template: '' })
class AccountPageStub {}

/** A snapshot tree from the root down: each entry is the component of one route, or null for a route without one. */
function route(...components: (typeof DashboardPageStub | null)[]): RouteNode {
  const [component, ...rest] = components;
  return {
    component: component ?? null,
    firstChild: rest.length > 0 ? route(...rest) : null,
  };
}

function stubReducedMotion(reduced: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reduced && query === '(prefers-reduced-motion: reduce)',
  }));
}

function createTransition(from: RouteNode, to: RouteNode): { skipped: () => boolean } {
  let skipped = false;
  onPageTransitionCreated({
    transition: {
      skipTransition: () => {
        skipped = true;
      },
    },
    from,
    to,
  });
  return { skipped: () => skipped };
}

describe('onPageTransitionCreated', () => {
  beforeEach(() => {
    stubReducedMotion(false);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('AC-UI-13 a change of page component lets the transition run', () => {
    const transition = createTransition(
      route(null, null, DashboardPageStub),
      route(null, null, AccountPageStub),
    );

    expect(transition.skipped()).toBe(false);
  });

  it('AC-UI-14 DEC-58 a navigation that keeps the page component skips the transition', () => {
    const transition = createTransition(
      route(null, null, DashboardPageStub),
      route(null, null, DashboardPageStub),
    );

    expect(transition.skipped()).toBe(true);
  });

  it('AC-UI-14 DEC-58 opening a routed dialog over the page skips the transition', () => {
    const transition = createTransition(
      route(null, null, DashboardPageStub),
      route(null, null, DashboardPageStub, null),
    );

    expect(transition.skipped()).toBe(true);
  });

  it('AC-UI-14 DEC-58 closing a routed dialog skips the transition', () => {
    const transition = createTransition(
      route(null, null, AccountPageStub, null),
      route(null, null, AccountPageStub),
    );

    expect(transition.skipped()).toBe(true);
  });

  it('AC-UI-15 a change of page component under reduced motion skips the transition', () => {
    stubReducedMotion(true);

    const transition = createTransition(
      route(null, null, DashboardPageStub),
      route(null, null, AccountPageStub),
    );

    expect(transition.skipped()).toBe(true);
  });
});
