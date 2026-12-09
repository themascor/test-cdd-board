import { inject } from '@angular/core';
import { Router, type ActivatedRouteSnapshot, type CanActivateFn } from '@angular/router';

import { RoleStore } from '../../../core/auth/role.store';
import { ToastService } from '../../../shared/components/toast/toast.service';

/** The translation key of the toast a viewer sees (AC-POL-03). */
const UNDERWRITERS_ONLY_KEY = 'policy.dialog.underwritersOnly';

/** The `:id` of the account the route sits under. */
export function accountIdOf(route: ActivatedRouteSnapshot): string {
  for (const segment of [...route.pathFromRoot].reverse()) {
    const id = segment.paramMap.get('id');
    if (id !== null) return id;
  }
  return '';
}

/**
 * Lets an underwriter into the policy form routes and sends a viewer back to `/accounts/:id`
 * with a toast (AC-POL-03, DEC-09).
 */
export const policyRoleGuard: CanActivateFn = (route) => {
  if (inject(RoleStore).role() === 'underwriter') return true;
  inject(ToastService).show(UNDERWRITERS_ONLY_KEY, 'error');
  return inject(Router).createUrlTree(['/accounts', accountIdOf(route)]);
};
