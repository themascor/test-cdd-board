import { inject, Injectable, signal, type Signal } from '@angular/core';

import { DEFAULT_ROLE, ROLE_STORAGE_KEY, ROLES } from './auth.constants';
import { ROLE_STORAGE } from './auth.tokens';
import type { Role } from './models/role.model';

/**
 * The signed-in user's role: `underwriter` or `viewer`, kept in `localStorage`, `underwriter`
 * until chosen (DEC-09). The avatar menu sets it; the authorization interceptor and the policy
 * guard read it.
 */
@Injectable({ providedIn: 'root' })
export class RoleStore {
  private readonly storage = inject(ROLE_STORAGE);
  private readonly current = signal<Role>(this.readKeptRole());

  /** The current role. */
  readonly role: Signal<Role> = this.current.asReadonly();

  /** Switches the role and remembers it. */
  setRole(role: Role): void {
    this.current.set(role);
    try {
      this.storage.setItem(ROLE_STORAGE_KEY, role);
    } catch {
      // Storage can be full or blocked; the role then lasts for this visit only.
    }
  }

  private readKeptRole(): Role {
    try {
      const kept = this.storage.getItem(ROLE_STORAGE_KEY);
      return ROLES.find((role) => role === kept) ?? DEFAULT_ROLE;
    } catch {
      return DEFAULT_ROLE;
    }
  }
}
