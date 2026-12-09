import { InjectionToken } from '@angular/core';

import type { RoleStorage } from './models/role.model';

/** Where the role is kept: the browser's `localStorage`; a test provides a fake (DEC-09). */
export const ROLE_STORAGE = new InjectionToken<RoleStorage>('ROLE_STORAGE', {
  providedIn: 'root',
  factory: () => localStorage,
});
