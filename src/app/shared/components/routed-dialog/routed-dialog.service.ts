import { hasModifierKey } from '@angular/cdk/keycodes';
import { Dialog, DialogConfig, type DialogRef } from '@angular/cdk/dialog';
import { Location } from '@angular/common';
import { Injector, inject, runInInjectionContext } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import {
  EMPTY,
  Observable,
  catchError,
  distinctUntilChanged,
  filter,
  map,
  switchMap,
  tap,
  type Subscription,
} from 'rxjs';

import type { RoutedDialogConfig, RoutedDialogTarget } from './models/routed-dialog.model';
import { ROUTED_DIALOG_OPTIONS } from './routed-dialog.constants';
import { isSameTarget, targetOf } from './routed-dialog.utils';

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
    return runInInjectionContext(this.injector, () => this.config.loadRecord(target)).pipe(
      switchMap((record) => this.open(target, record, back)),
      // A record that can't be loaded (the use has said why) leaves nothing to show.
      catchError(() => {
        back();
        return EMPTY;
      }),
    );
  }

  /** The dialog for a loaded record: opened on subscribe, closed on unsubscribe. */
  private open(
    target: RoutedDialogTarget,
    record: TRecord | null,
    back: () => void,
  ): Observable<never> {
    return new Observable<never>(() => {
      // Escape and the backdrop wait while a save is in flight, so its answer reaches the dialog.
      const saving = { current: false };
      const dialogRef = this.dialog.open(
        this.config.component,
        Object.assign(new DialogConfig<TData, DialogRef>(), ROUTED_DIALOG_OPTIONS, {
          ariaLabelledBy: this.config.titleId,
          data: this.dataFor(target, record, back, saving),
        }),
      );
      const wayOut = this.leaveOnWayOut(dialogRef, () => {
        if (!saving.current) back();
      });
      return () => {
        wayOut.unsubscribe();
        dialogRef.close();
      };
    });
  }

  /** The data of the dialog component, read in the injection context of the route that provides it. */
  private dataFor(
    target: RoutedDialogTarget,
    record: TRecord | null,
    back: () => void,
    saving: { current: boolean },
  ): TData {
    return runInInjectionContext(this.injector, () =>
      this.config.dialogData({
        target,
        record,
        cancel: back,
        whileSaving: async (work) => {
          saving.current = true;
          try {
            return await work();
          } finally {
            saving.current = false;
          }
        },
      }),
    );
  }

  /**
   * The dialog doesn't close itself (`disableClose`): each way out goes back to the page, and the
   * dialog closes as the route is left.
   */
  private leaveOnWayOut(dialogRef: DialogRef, leave: () => void): Subscription {
    const wayOut = dialogRef.backdropClick.subscribe(leave);
    wayOut.add(
      dialogRef.keydownEvents
        .pipe(filter((event) => event.key === 'Escape' && !hasModifierKey(event)))
        .subscribe((event) => {
          event.preventDefault();
          leave();
        }),
    );
    return wayOut;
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
