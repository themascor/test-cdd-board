import { InjectionToken, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { distinctUntilChanged, filter, map, startWith, type Observable } from 'rxjs';

import type { Account } from '@api/index';

import { accountOf } from './account.utils';

/**
 * The account of the route the router is at, now and after every navigation. A store provided in
 * the account route's `providers` gets the root `ActivatedRoute`, not the account route's, so it
 * reads the router's state instead (AD-20). It keeps the last account while the router is at
 * another route.
 */
export const ROUTE_ACCOUNT = new InjectionToken<Observable<Account>>('ROUTE_ACCOUNT', {
  factory: () => {
    const router = inject(Router);
    return router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      startWith(null),
      map(() => accountOf(router.routerState.snapshot)),
      filter((account) => account !== undefined),
      distinctUntilChanged(),
    );
  },
});
