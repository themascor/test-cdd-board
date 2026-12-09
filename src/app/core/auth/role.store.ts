import { Injectable, type Signal } from '@angular/core';

import type { Role } from './models/role.model';

/**
 * The signed-in user's role: `underwriter` or `viewer`, kept in `localStorage`, `underwriter`
 * until chosen (DEC-09). The avatar menu sets it; the authorization interceptor and the policy
 * guard read it.
 */
@Injectable({ providedIn: 'root' })
export class RoleStore {
  /** The current role. */
  readonly role: Signal<Role> = (() => {
    throw new Error('not implemented');
  })();

  /** Switches the role and remembers it. */
  setRole(_role: Role): void {
    throw new Error('not implemented');
  }
}
