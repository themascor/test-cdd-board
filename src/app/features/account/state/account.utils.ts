import type { RouterStateSnapshot } from '@angular/router';

import type { Account } from '@api/index';

import { ACCOUNT_DATA_KEY } from './account.constants';

/**
 * The account the router's current route resolved, or `undefined` when the router is at no
 * account route. The resolved account sits on the route of `/accounts/:id`; the form routes
 * below it inherit it.
 */
export function accountOf(state: RouterStateSnapshot): Account | undefined {
  let account: Account | undefined;
  for (let route = state.root; ;) {
    const resolved = route.data[ACCOUNT_DATA_KEY] as Account | undefined;
    if (resolved) account = resolved;
    if (!route.firstChild) return account;
    route = route.firstChild;
  }
}
