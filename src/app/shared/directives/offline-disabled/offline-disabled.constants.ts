import type { ConnectedPosition } from '@angular/cdk/overlay';

/** Gap between a control and its tooltip, in px. */
const TOOLTIP_OFFSET_PX = 8;

/** Above the control first, below it when there is no room above. */
export const TOOLTIP_POSITIONS: readonly ConnectedPosition[] = [
  {
    originX: 'center',
    originY: 'top',
    overlayX: 'center',
    overlayY: 'bottom',
    offsetY: -TOOLTIP_OFFSET_PX,
  },
  {
    originX: 'center',
    originY: 'bottom',
    overlayX: 'center',
    overlayY: 'top',
    offsetY: TOOLTIP_OFFSET_PX,
  },
];

/** Keys that activate a button. */
export const ACTIVATION_KEYS: readonly string[] = ['Enter', ' '];
