import type { ToastKind } from './models/toast.model';

/** How long a toast stays before it dismisses itself (AC-UI-08). */
export const TOAST_DISMISS_MS = 5000;

/** The dot colour of each toast kind, from the tokens. */
export const TOAST_ACCENT: Readonly<Record<ToastKind, string>> = {
  info: 'bg-primary',
  success: 'bg-success',
  error: 'bg-danger',
};

/** The attribute that marks a toast element in the stack, for measuring where each one sits. */
export const TOAST_SELECTOR = '[data-toast]';

/** The transition a toast uses to glide into the space a leaving toast freed. */
export const TOAST_GLIDE_TRANSITION = 'transform var(--duration-300) var(--ease-soft)';
