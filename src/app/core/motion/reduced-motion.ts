import { computed, Injectable, type Signal } from '@angular/core';

/**
 * Whether the person asks for reduced motion (AD-41): `reduced` starts from the
 * `prefers-reduced-motion: reduce` media query and follows its `change` event. Where `matchMedia`
 * is missing it is `false`.
 */
@Injectable({ providedIn: 'root' })
export class ReducedMotion {
  /** True while the person prefers reduced motion. */
  readonly reduced: Signal<boolean> = computed(() => {
    throw new Error('not implemented');
  });
}
