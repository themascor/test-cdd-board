import { Injectable, signal, type Signal } from '@angular/core';

/**
 * The new-version prompt's state (DEC-70): it shows once the service worker reports a new
 * version ready, until the person reloads onto it or dismisses it.
 */
@Injectable({ providedIn: 'root' })
export class UpdatePrompt {
  /** True while the prompt is on screen. */
  readonly visible: Signal<boolean> = signal(false).asReadonly();

  /** Activates the ready version, then reloads the page onto it. */
  reload(): Promise<void> {
    throw new Error('not implemented');
  }

  /** Hides the prompt until the next new version is ready. */
  dismiss(): void {
    throw new Error('not implemented');
  }
}
