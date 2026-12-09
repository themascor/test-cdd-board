import { inject } from '@angular/core';
import { Router, type ActivatedRouteSnapshot, type CanActivateFn } from '@angular/router';

import { ToastService } from '@shared/components/toast/toast.service';

import { RoleStore } from './role.store';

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
export function underwriterGuard(options: UnderwriterGuardOptions): CanActivateFn {
  return (route) => {
    if (inject(RoleStore).role() === 'underwriter') return true;
    inject(ToastService).show(options.toastKey, 'error');
    return inject(Router).parseUrl(options.redirectTo(route));
  };
}
