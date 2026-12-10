import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, inject, signal, type Signal } from '@angular/core';

/**
 * Whether the browser reports a network (DEC-67): `online` starts from `navigator.onLine` and
 * follows the window's `online` and `offline` events. A failed request alone changes nothing.
 */
@Injectable({ providedIn: 'root' })
export class NetworkStatus {
  private readonly window = inject(DOCUMENT).defaultView;
  private readonly state = signal(this.window?.navigator.onLine ?? true);

  /** True while the browser reports a network. */
  readonly online: Signal<boolean> = this.state.asReadonly();

  constructor() {
    const window = this.window;
    if (!window) {
      return;
    }
    const goOnline = (): void => {
      this.state.set(true);
    };
    const goOffline = (): void => {
      this.state.set(false);
    };
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    });
  }
}
