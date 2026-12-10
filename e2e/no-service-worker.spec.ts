import { expect, test } from '@playwright/test';

test('AC-PWA-06 the dev server runs without a service worker: no controller and no registration', async ({
  page,
}) => {
  await page.goto('/dashboard');
  await page.locator('h1').first().waitFor();

  const state = await page.evaluate(async () => ({
    controller: navigator.serviceWorker.controller === null ? null : 'controlled',
    registrations: (await navigator.serviceWorker.getRegistrations()).length,
  }));

  expect(state).toEqual({ controller: null, registrations: 0 });
});
