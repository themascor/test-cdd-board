import type { ActivatedRouteSnapshot, CanActivateFn } from '@angular/router';

/** What a use of the underwriter guard gives it (AD-22). */
export interface UnderwriterGuardOptions {
  /** The URL a viewer is sent to, from the route they tried to open. */
  readonly redirectTo: (route: ActivatedRouteSnapshot) => string;
  /** The translation key of the toast the viewer sees. */
  readonly toastKey: string;
}

/**
 * A `CanActivate` guard that lets an underwriter in, and sends a viewer to `redirectTo` with an
 * error toast (AD-22, DEC-09).
 */
export function underwriterGuard(_options: UnderwriterGuardOptions): CanActivateFn {
  throw new Error('not implemented');
}
