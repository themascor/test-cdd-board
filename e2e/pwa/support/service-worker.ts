import type { Page } from '@playwright/test';

/** The first load installs the worker, which then claims the page and prefetches the app frame. */
const INSTALL_TIMEOUT_MS = 60_000;

/** Waits until the service worker controls the page (AC-PWA-06). */
export async function waitForServiceWorkerControl(page: Page): Promise<void> {
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, {
    timeout: INSTALL_TIMEOUT_MS,
  });
}

/**
 * Waits until the service worker has put every file of `ngsw.json`'s asset groups in its caches,
 * which is what lets the app frame open with the network off (AC-PWA-07).
 */
export async function waitForAppFrameCached(page: Page): Promise<void> {
  await waitForServiceWorkerControl(page);
  await page.waitForFunction(
    async () => {
      interface Manifest {
        assetGroups: { urls: string[] }[];
      }
      const response = await fetch('/ngsw.json', { cache: 'no-store' });
      const manifest = (await response.json()) as Manifest;
      const wanted = manifest.assetGroups.flatMap((group) => group.urls);
      const cached = new Set<string>();
      for (const name of await caches.keys()) {
        if (!/:assets:.+:cache$/.test(name)) continue;
        const cache = await caches.open(name);
        for (const request of await cache.keys()) cached.add(new URL(request.url).pathname);
      }
      return wanted.every((url) => cached.has(url));
    },
    undefined,
    { timeout: INSTALL_TIMEOUT_MS },
  );
}

/**
 * The paths (with query) of the `/api` responses the worker holds in its data-group caches
 * (AC-PWA-08), which fill only from requests a controlled page made.
 */
export async function cachedApiPaths(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const paths: string[] = [];
    for (const name of await caches.keys()) {
      if (!/:data:.*:cache$/.test(name)) continue;
      const cache = await caches.open(name);
      for (const request of await cache.keys()) {
        const url = new URL(request.url);
        paths.push(url.pathname + url.search);
      }
    }
    return paths;
  });
}
