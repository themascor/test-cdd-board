import { DestroyRef, inject, Injectable, signal, type Signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';

import { REDUCED_MOTION_QUERY } from './reduced-motion.constants';

/**
 * Whether the person asks for reduced motion (AD-41): `reduced` starts from the
 * `prefers-reduced-motion: reduce` media query and follows its `change` event. Where `matchMedia`
 * is missing it is `false`.
 */
@Injectable({ providedIn: 'root' })
export class ReducedMotion {
  private readonly state = signal(false);

  /** True while the person prefers reduced motion. */
  readonly reduced: Signal<boolean> = this.state.asReadonly();

  constructor() {
    // `matchMedia` is missing in jsdom, so the window is typed with every member optional.
    const view: Partial<Window> | null = inject(DOCUMENT).defaultView;
    const media = view?.matchMedia?.(REDUCED_MOTION_QUERY);
    if (!media) {
      return;
    }
    this.state.set(media.matches);
    const follow = (event: { matches: boolean }): void => {
      this.state.set(event.matches);
    };
    media.addEventListener('change', follow);
    inject(DestroyRef).onDestroy(() => {
      media.removeEventListener('change', follow);
    });
  }
}
