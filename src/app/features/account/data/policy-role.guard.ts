import type { CanActivateFn } from '@angular/router';

/**
 * Lets an underwriter into the policy form routes and sends a viewer back to `/accounts/:id`
 * with a toast (AC-POL-03, DEC-09).
 */
export const policyRoleGuard: CanActivateFn = () => {
  throw new Error('not implemented');
};
