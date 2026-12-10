import type { BrowserContext } from '@playwright/test';

/** Cuts the network for every page of the context, the service worker's requests included. */
export async function goOffline(context: BrowserContext): Promise<void> {
  await context.setOffline(true);
}

/** Brings the network back. */
export async function goOnline(context: BrowserContext): Promise<void> {
  await context.setOffline(false);
}
