import type { ActivatedRouteSnapshot } from '@angular/router';

/** What a use of the underwriter guard gives it (AD-22). */
export interface UnderwriterGuardOptions {
  /** The URL a viewer is sent to, from the route they tried to open. */
  readonly redirectTo: (route: ActivatedRouteSnapshot) => string;
  /** The translation key of the toast the viewer sees. */
  readonly toastKey: string;
}
