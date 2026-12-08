import { StatusDotColor } from './models/status-dot.model';

/** Utility classes per colour role, written out in full so Tailwind finds them. */
export const COLOR_CLASSES: Record<StatusDotColor, string> = {
  primary: 'bg-primary',
  'primary-strong': 'bg-primary-strong',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
};
