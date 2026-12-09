import { Injectable, signal, type Signal } from '@angular/core';

import type { Toast, ToastKind } from './models/toast.model';
import { TOAST_DISMISS_MS } from './toast.constants';

/**
 * The toasts on screen. Callers pass a translation key and a kind; `<app-toast-host>` shows
 * them. A toast dismisses itself after 5 s (AC-UI-08), or when `dismiss` is called.
 */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly items = signal<readonly Toast[]>([]);
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();
  private nextId = 1;

  /** The visible toasts, oldest first. */
  readonly toasts: Signal<readonly Toast[]> = this.items.asReadonly();

  /** Shows a toast and returns its id. */
  show(messageKey: string, kind: ToastKind = 'info'): number {
    const id = this.nextId++;
    this.items.update((toasts) => [...toasts, { id, messageKey, kind }]);
    this.timers.set(
      id,
      setTimeout(() => {
        this.dismiss(id);
      }, TOAST_DISMISS_MS),
    );
    return id;
  }

  /** Removes a toast now; unknown ids are ignored. */
  dismiss(id: number): void {
    const timer = this.timers.get(id);
    if (timer !== undefined) {
      clearTimeout(timer);
      this.timers.delete(id);
    }
    this.items.update((toasts) => toasts.filter((toast) => toast.id !== id));
  }
}
