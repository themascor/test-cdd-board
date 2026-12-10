import type { EnvironmentProviders } from '@angular/core';
import { provideServiceWorker } from '@angular/service-worker';

/** The worker script `ng build` writes next to `index.html` (AD-37). */
export const SERVICE_WORKER_SCRIPT = 'ngsw-worker.js';

/** Registers once the app is stable, or after 30 s, so the worker never delays the first render. */
export const SERVICE_WORKER_REGISTRATION_STRATEGY = 'registerWhenStable:30000';

/** The providers of Angular's service worker: on in production builds, off in dev mode (AD-37). */
export function provideAppServiceWorker(devMode: boolean): EnvironmentProviders {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- Angular types its options as the class SwRegistrationOptions, which is only a plain options bag.
  return provideServiceWorker(SERVICE_WORKER_SCRIPT, {
    enabled: !devMode,
    registrationStrategy: SERVICE_WORKER_REGISTRATION_STRATEGY,
  });
}
