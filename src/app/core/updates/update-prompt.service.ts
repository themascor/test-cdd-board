import { DestroyRef, Injectable, inject, signal, type Signal } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';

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
    const subscription = this.swUpdate.versionUpdates.subscribe((event) => {
      if (event.type === 'VERSION_READY') {
        this.state.set(true);
      }
    });
    inject(DestroyRef).onDestroy(() => {
      subscription.unsubscribe();
    });
  }

  /** Activates the ready version, then reloads the page onto it. */
  async reload(): Promise<void> {
    await this.swUpdate?.activateUpdate();
    this.reloadPage();
  }

  /** Hides the prompt until the next new version is ready. */
  dismiss(): void {
    this.state.set(false);
  }
}
