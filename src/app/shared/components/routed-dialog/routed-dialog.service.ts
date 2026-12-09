import { hasModifierKey } from '@angular/cdk/keycodes';
import { Dialog, DialogConfig, type DialogRef } from '@angular/cdk/dialog';
import { Location } from '@angular/common';
import {
  Injector,
  inject,
  makeEnvironmentProviders,
  provideEnvironmentInitializer,
  runInInjectionContext,
  type EnvironmentProviders,
} from '@angular/core';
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
  switchMap,
  tap,
} from 'rxjs';

import type { RoutedDialogConfig, RoutedDialogTarget } from './models/routed-dialog.model';
import { ROUTED_DIALOG_OPTIONS } from './routed-dialog.constants';

/** The dialog route the router is at, or `null` when it is at none. */
function targetOf(state: RouterStateSnapshot, dataKey: string): RoutedDialogTarget | null {
  const params: Record<string, string> = {};
  let route: ActivatedRouteSnapshot | null = state.root;
  while (route) {
    for (const key of route.paramMap.keys) {
      params[key] = route.paramMap.get(key) ?? '';
    }
    const kind = route.routeConfig?.data?.[dataKey] as string | undefined;
    if (kind) return { kind, params };
    route = route.firstChild;
  }
  return null;
}

function isSameTarget(a: RoutedDialogTarget | null, b: RoutedDialogTarget | null): boolean {
  if (a === null || b === null) return a === b;
  const keys = new Set([...Object.keys(a.params), ...Object.keys(b.params)]);
  return a.kind === b.kind && [...keys].every((key) => a.params[key] === b.params[key]);
}

/**
 * Opens a dialog in a CDK dialog while the router is at a route whose `data` names it, and
 * closes it when the router leaves that route (AD-21, AD-15). Cancel, Escape and the backdrop
 * navigate back to the URL the use names, and leaving the route is what closes the dialog (the CDK
 * restores the focus on close). A route guard has already kept out whoever may not open the dialog.
 *
 * It listens to the router, rather than sitting in a routed component, because the dialog's
 * routes have no outlet to fill: the page frame's template belongs to the page, and a section
 * that opens the dialog may be deferred until it nears the viewport, which would hold back a
 * dialog reached by URL. A use provides it in the `providers` of a route (`provideRoutedDialog`),
 * which starts it with the first visit to that route.
 */
export class RoutedDialog<TRecord, TData> {
  private readonly dialog = inject(Dialog);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly injector = inject(Injector);

  private currentUrl: string | null = null;
  private previousUrl: string | null = null;

  constructor(private readonly config: RoutedDialogConfig<TRecord, TData>) {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        tap((event) => {
          this.previousUrl = this.currentUrl;
          this.currentUrl = event.urlAfterRedirects;
        }),
        map(() => targetOf(this.router.routerState.snapshot, config.dataKey)),
        distinctUntilChanged(isSameTarget),
        // A different target, or none, closes the dialog of the previous one.
        switchMap((target) => (target ? this.show(target) : EMPTY)),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  /** The dialog for a target, open for as long as this is subscribed. */
  private show(target: RoutedDialogTarget): Observable<never> {
    const back = this.backFrom(target);
    const config = this.config;
    return runInInjectionContext(this.injector, () => config.loadRecord(target)).pipe(
      switchMap(
        (record) =>
          new Observable<never>(() => {
            // Escape and the backdrop wait while a save is in flight, so its answer reaches the dialog.
            let saving = false;
            const backUnlessSaving = (): void => {
              if (!saving) back();
            };
            const data = runInInjectionContext(this.injector, () =>
              config.dialogData({
                target,
                record,
                cancel: back,
                whileSaving: async (work) => {
                  saving = true;
                  try {
                    return await work();
                  } finally {
                    saving = false;
                  }
                },
              }),
            );
            const ref = this.dialog.open(
              config.component,
              Object.assign(new DialogConfig<TData, DialogRef>(), ROUTED_DIALOG_OPTIONS, {
                ariaLabelledBy: config.titleId,
                data,
              }),
            );
            // The dialog doesn't close itself (`disableClose`): each way out goes back to the
            // page, and the dialog closes as the route is left.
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
      // A record that can't be loaded (the use has said why) leaves nothing to show.
      catchError(() => {
        back();
        return EMPTY;
      }),
    );
  }

  /**
   * Leaves the dialog's route for the page behind it. A dialog opened from the page goes back in
   * the history, so the browser's Back button then leaves the page; one opened by URL replaces
   * its entry.
   */
  private backFrom(target: RoutedDialogTarget): () => void {
    const backUrl = this.config.backUrl(target);
    const fromPage = this.previousUrl?.split(/[?#]/)[0] === backUrl;
    let left = false;
    return () => {
      if (left) return;
      left = true;
      if (fromPage) {
        this.location.back();
      } else {
        void this.router.navigate([backUrl], {
          replaceUrl: true,
          queryParamsHandling: this.config.keepQueryParams ? 'preserve' : '',
        });
      }
    };
  }
}

/**
 * Provides a routed dialog and starts it with the route that provides it (AD-21). A dialog is
 * provided under one token, so a route's injector holds one routed dialog.
 */
export function provideRoutedDialog<TRecord, TData>(
  config: RoutedDialogConfig<TRecord, TData>,
): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: RoutedDialog, useFactory: () => new RoutedDialog(config) },
    provideEnvironmentInitializer(() => {
      inject(RoutedDialog);
    }),
  ]);
}
