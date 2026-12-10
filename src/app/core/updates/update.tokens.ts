import { DOCUMENT } from '@angular/common';
import { InjectionToken, inject } from '@angular/core';

/** Reloads the page; a test provides a fake so the test runner's page stays put. */
export const PAGE_RELOAD = new InjectionToken<() => void>('PAGE_RELOAD', {
  providedIn: 'root',
  factory: () => {
    const location = inject(DOCUMENT).location;
    return () => {
      location.reload();
    };
  },
});
