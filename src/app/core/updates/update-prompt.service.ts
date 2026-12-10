import { Injectable, inject, signal, type Signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SwUpdate, type VersionReadyEvent } from '@angular/service-worker';
import { filter } from 'rxjs';

import { PAGE_RELOAD } from './update.tokens';

/**
 * The new-version prompt's state (DEC-70): it shows once the service worker reports a new
 * version ready, until the person reloads onto it or dismisses it. With the worker disabled
 * (the dev server) it never shows.
 */
@Injectable({ providedIn: 'root' })
export class UpdatePrompt {
  // Without `provideServiceWorker` (a test host) there is no `SwUpdate`: the prompt stays hidden.
  private readonly swUpdate = inject(SwUpdate, { optional: true });
  private readonly reloadPage = inject(PAGE_RELOAD);
  private readonly state = signal(false);

  /** True while the prompt is on screen. */
  readonly visible: Signal<boolean> = this.state.asReadonly();

  constructor() {
    if (!this.swUpdate?.isEnabled) {
      return;
    }
    this.swUpdate.versionUpdates
      .pipe(
        filter((event): event is VersionReadyEvent => event.type === 'VERSION_READY'),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        this.state.set(true);
      });
  }

  /** Activates the ready version, then reloads the page onto it. */
  async reload(): Promise<void> {
    // A failed activation still lands the person on whatever version the worker serves.
    await this.swUpdate?.activateUpdate().catch(() => undefined);
    this.reloadPage();
  }

  /** Hides the prompt until the next new version is ready. */
  dismiss(): void {
    this.state.set(false);
  }
}
