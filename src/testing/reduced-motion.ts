import type { Provider, Signal } from '@angular/core';

import { ReducedMotion } from '@core/motion/reduced-motion';

/**
 * Provides a fake `ReducedMotion` that reads `reduced`, so a unit test turns the preference on and
 * off by setting a signal it owns (AD-41).
 */
export function provideReducedMotion(reduced: Signal<boolean>): Provider {
  return { provide: ReducedMotion, useValue: { reduced } };
}
