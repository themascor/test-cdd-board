import type { ActivatedRouteSnapshot, CanActivateFn } from '@angular/router';

import { underwriterGuard } from '@core/auth/underwriter.guard';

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
 * with a toast (AC-POL-03, DEC-09, AD-22).
 */
export const policyRoleGuard: CanActivateFn = underwriterGuard({
  redirectTo: (route) => `/accounts/${accountIdOf(route)}`,
  toastKey: UNDERWRITERS_ONLY_KEY,
});
