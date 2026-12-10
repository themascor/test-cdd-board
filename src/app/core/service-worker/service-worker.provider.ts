import type { EnvironmentProviders } from '@angular/core';

/** The providers of Angular's service worker: on in production builds, off in dev mode (AD-37). */
export function provideAppServiceWorker(_devMode: boolean): EnvironmentProviders {
  throw new Error('not implemented');
}
