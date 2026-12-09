import { hasModifierKey } from '@angular/cdk/keycodes';
import { Dialog, DialogConfig, type DialogRef } from '@angular/cdk/dialog';
import { Location } from '@angular/common';
import { Injectable, Injector, inject } from '@angular/core';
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
  tap,
} from 'rxjs';

import { PoliciesService, type Policy } from '@api/index';
import { PoliciesTableStore } from '@features/account/policies-table/state/policies-table.store';
import { accountIdOf } from '@features/account/data/policy-role.guard';

import type {
  PolicyDialogData,
  PolicyDialogMode,
  PolicyDialogTarget,
} from './models/policy-dialog.model';
import { PolicyDialog } from './policy-dialog.component';
import { POLICY_DIALOG_DATA_KEY, POLICY_DIALOG_OPTIONS } from './policy-dialog.constants';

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
 * router leaves them. Cancel, Escape and the backdrop navigate back to `/accounts/:id`,
 * and leaving the form route is what closes the dialog: the page's scroll position and the focus
 * are restored after the router's own scroll, so the page stays where it was. The role guard of the routes has already kept a viewer out (AC-POL-03).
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
  private readonly location = inject(Location);
  private readonly api = inject(PoliciesService);
  private readonly injector = inject(Injector);

  private currentUrl: string | null = null;
  private previousUrl: string | null = null;

  constructor() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        tap((event) => {
          this.previousUrl = this.currentUrl;
          this.currentUrl = event.urlAfterRedirects;
        }),
        map(() => policyDialogTargetOf(this.router.routerState.snapshot)),
        distinctUntilChanged(isSameTarget),
        // A different target, or none, closes the dialog of the previous one.
        switchMap((target) => (target ? this.show(target) : EMPTY)),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  /** The dialog for a target, open for as long as this is subscribed. */
  private show(target: PolicyDialogTarget): Observable<never> {
    const back = this.backFrom(target);
    const policy$: Observable<Policy | null> =
      target.policyId === null ? of(null) : this.api.getPolicy(Number(target.policyId));
    return policy$.pipe(
      switchMap(
        (policy) =>
          new Observable<never>(() => {
            // Read when a dialog opens, so that a visit to the page doesn't fetch the policies twice.
            const store = this.injector.get(PoliciesTableStore);
            // Escape and the backdrop wait while a save is in flight, so its answer reaches the form.
            let saving = false;
            const backUnlessSaving = (): void => {
              if (!saving) back();
            };
            const data: PolicyDialogData = {
              policy,
              cancel: back,
              save: async (value) => {
                saving = true;
                try {
                  return await store.save(value, policy);
                } finally {
                  saving = false;
                }
              },
            };
            const ref = this.dialog.open(
              PolicyDialog,
              Object.assign(
                new DialogConfig<PolicyDialogData, DialogRef<unknown, PolicyDialog>>(),
                POLICY_DIALOG_OPTIONS,
                { data },
              ),
            );
            // The dialog doesn't close itself (`disableClose`): each way out goes back to the
            // Account page, and the dialog closes as the route is left.
            const backdrop = ref.backdropClick.subscribe(backUnlessSaving);
            const escape = ref.keydownEvents
              .pipe(filter((event) => event.key === 'Escape' && !hasModifierKey(event)))
              .subscribe((event) => {
                event.preventDefault();
                backUnlessSaving();
              });
            return () => {
              backdrop.unsubscribe();
              escape.unsubscribe();
              ref.close();
            };
          }),
      ),
      // A policy that can't be loaded (the error toast has said why) leaves nothing to edit.
      catchError(() => {
        back();
        return EMPTY;
      }),
    );
  }

  /**
   * Leaves the form route for the Account page. A dialog opened from the page goes back in the
   * history, so the browser's Back button then leaves the page; one opened by URL replaces its
   * entry.
   */
  private backFrom(target: PolicyDialogTarget): () => void {
    const accountUrl = `/accounts/${target.accountId}`;
    const fromAccount = this.previousUrl?.split(/[?#]/)[0] === accountUrl;
    let left = false;
    return () => {
      if (left) return;
      left = true;
      if (fromAccount) {
        this.location.back();
      } else {
        void this.router.navigate(['/accounts', target.accountId], { replaceUrl: true });
      }
    };
  }
}
