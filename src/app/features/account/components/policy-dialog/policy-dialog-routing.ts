import { Dialog, DialogConfig, type DialogRef } from '@angular/cdk/dialog';
import { Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NavigationEnd,
  Router,
  type ActivatedRouteSnapshot,
  type RouterStateSnapshot,
} from '@angular/router';
import {
  EMPTY,
  Observable,
  catchError,
  distinctUntilChanged,
  filter,
  map,
  of,
  switchMap,
} from 'rxjs';

import { PoliciesService, type Policy } from '../../../../api/generated';
import { accountIdOf } from '../../data/policy-role.guard';
import type {
  PolicyDialogData,
  PolicyDialogMode,
  PolicyDialogTarget,
} from './models/policy-dialog.model';
import { POLICY_DIALOG_DATA_KEY, POLICY_DIALOG_OPTIONS } from './policy-dialog.constants';
import { PolicyDialog } from './policy-dialog.component';

/** The policy form route the router is at, or `null` when it is at none (DEC-10). */
export function policyDialogTargetOf(state: RouterStateSnapshot): PolicyDialogTarget | null {
  let route: ActivatedRouteSnapshot | null = state.root;
  while (route) {
    const mode = route.routeConfig?.data?.[POLICY_DIALOG_DATA_KEY] as PolicyDialogMode | undefined;
    if (mode) {
      return {
        mode,
        accountId: accountIdOf(route),
        policyId: route.paramMap.get('policyId'),
      };
    }
    route = route.firstChild;
  }
  return null;
}

function isSameTarget(a: PolicyDialogTarget | null, b: PolicyDialogTarget | null): boolean {
  return a?.mode === b?.mode && a?.accountId === b?.accountId && a?.policyId === b?.policyId;
}

/**
 * Opens the policy form in a CDK dialog while the router is at `policies/new` or
 * `policies/:policyId/edit` of `/accounts/:id` (AC-POL-02, DEC-10, AD-15), and closes it when the
 * router leaves them. Cancel, Escape and the backdrop close the dialog and navigate back to
 * `/accounts/:id`. The role guard of the routes has already kept a viewer out (AC-POL-03).
 *
 * It listens to the router, rather than sitting in a routed component, because the child routes
 * have no outlet to fill: the Account page's template is the page frame's (AD-05), and the
 * Policies table is deferred until it nears the viewport, which would hold back a dialog reached
 * by URL. Provided by the Account routes, which start it with the first visit to an account.
 */
@Injectable()
export class PolicyDialogRouting {
  private readonly dialog = inject(Dialog);
  private readonly router = inject(Router);
  private readonly api = inject(PoliciesService);

  constructor() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        map(() => policyDialogTargetOf(this.router.routerState.snapshot)),
        distinctUntilChanged(isSameTarget),
        // A different target, or none, closes the dialog of the previous one.
        switchMap((target) => (target ? this.show(target) : EMPTY)),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  /** The dialog for a target, open for as long as this is subscribed; it ends when the dialog closes. */
  private show(target: PolicyDialogTarget): Observable<never> {
    const policy$: Observable<Policy | null> =
      target.policyId === null ? of(null) : this.api.getPolicy(Number(target.policyId));
    return policy$.pipe(
      switchMap(
        (policy) =>
          new Observable<never>(() => {
            const ref = this.dialog.open(
              PolicyDialog,
              Object.assign(
                new DialogConfig<PolicyDialogData, DialogRef<unknown, PolicyDialog>>(),
                POLICY_DIALOG_OPTIONS,
                { data: { policy } },
              ),
            );
            const closed = ref.closed.subscribe(() => {
              this.back(target);
            });
            return () => {
              closed.unsubscribe();
              ref.close();
            };
          }),
      ),
      // A policy that can't be loaded (the error toast has said why) leaves nothing to edit.
      catchError(() => {
        this.back(target);
        return EMPTY;
      }),
    );
  }

  private back(target: PolicyDialogTarget): void {
    void this.router.navigate(['/accounts', target.accountId]);
  }
}
