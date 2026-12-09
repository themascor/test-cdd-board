import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';

import { ToastService } from '@shared/components/toast/toast.service';

import type { UnderwriterGuardOptions } from './models/underwriter-guard.model';
import { RoleStore } from './role.store';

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
