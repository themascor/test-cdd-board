import { Injectable, signal, type Signal } from '@angular/core';

import type { Toast, ToastKind } from './models/toast.model';

/**
 * The toasts on screen. Callers pass a translation key and a kind; `<app-toast-host>` shows
 * them. A toast dismisses itself after 5 s (AC-UI-08), or when `dismiss` is called.
 */
@Injectable({ providedIn: 'root' })
export class ToastService {
  /** The visible toasts, oldest first. */
  readonly toasts: Signal<readonly Toast[]> = signal<readonly Toast[]>([]).asReadonly();

  /** Shows a toast and returns its id. */
  show(_messageKey: string, _kind: ToastKind = 'info'): number {
    throw new Error('not implemented');
  }

  /** Removes a toast now; unknown ids are ignored. */
  dismiss(_id: number): void {
    throw new Error('not implemented');
  }
}
