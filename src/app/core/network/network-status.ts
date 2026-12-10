import { Injectable, computed, type Signal } from '@angular/core';

/**
 * Whether the browser reports a network (DEC-67): `online` starts from `navigator.onLine` and
 * follows the window's `online` and `offline` events. A failed request alone changes nothing.
 */
@Injectable({ providedIn: 'root' })
export class NetworkStatus {
  /** True while the browser reports a network. */
  readonly online: Signal<boolean> = computed(() => {
    throw new Error('not implemented');
  });
}
