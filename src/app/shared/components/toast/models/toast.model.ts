/** How a toast is announced and coloured: info and success politely, error as an alert. */
export type ToastKind = 'info' | 'success' | 'error';

/** One toast on screen. `messageKey` is a translation key, never display text (AC-I18N-01). */
export interface Toast {
  readonly id: number;
  readonly messageKey: string;
  readonly kind: ToastKind;
}
