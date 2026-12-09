import { expect, test } from '@playwright/test';

import { checkBadges, checkPage, revealDeferredSections } from './support/page-checks';

const ICON_SVG =
  '<svg width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="6" fill="currentColor"/></svg>';

/** A 32 px round badge holding a 24 px icon, `offset` px off its centre to the right. */
function badgeHtml(offset: number): string {
  return `<!doctype html><html lang="en"><head><title>t</title></head><body><main><h1>t</h1>
    <span data-check="badge" style="position:relative;display:block;width:32px;height:32px;border-radius:50%;background:#444">
      <span style="position:absolute;left:${String(4 + offset)}px;top:4px;display:block;width:24px;height:24px">${ICON_SVG}</span>
    </span></main></body></html>`;
}

test.describe('the badge check', () => {
  test('AC-TEST-06 fails for an icon offset by 2 px, naming the page, the width and the badge', async ({
    page,
  }) => {
    await page.setContent(badgeHtml(2));

    await expect(checkBadges(page, '/fixture/badge')).rejects.toThrow(
      /\/fixture\/badge.*1920 px.*badge.*span/s,
    );
  });

  test('AC-TEST-06 passes for a centred icon, and for a page with no badge', async ({ page }) => {
    await page.setContent(badgeHtml(0));
    await checkBadges(page, '/fixture/badge');

    await page.setContent(
      '<!doctype html><html lang="en"><body><main><h1>t</h1></main></body></html>',
    );
    await checkBadges(page, '/fixture/none');
  });

  test('AC-TEST-06 passes for an icon 1 px off its badge centre', async ({ page }) => {
    await page.setContent(badgeHtml(1));
    await checkBadges(page, '/fixture/badge');
  });

  test('AC-TEST-06 checkPage runs the badge check', async ({ page }) => {
    await page.route('**/__fixture/badge', (route) =>
      route.fulfill({ contentType: 'text/html', body: badgeHtml(2) }),
    );

    await expect(checkPage(page, '/__fixture/badge')).rejects.toThrow(/badge/);
  });
});

test.describe('the badges of the pages', () => {
  test('AC-UI-11 AC-TEST-06 every badge on /dashboard has its icon centred at 768, 1280 and 1920 px', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    await page.getByRole('heading', { name: 'Quick actions' }).waitFor();

    await checkBadges(page, '/dashboard');
  });

  test('AC-UI-11 AC-TEST-06 every badge on /accounts/3 has its icon centred at 768, 1280 and 1920 px', async ({
    page,
  }) => {
    await page.goto('/accounts/3');
    await page.getByRole('heading', { level: 1, name: 'Maritime Logistics Corp' }).waitFor();

    await checkBadges(page, '/accounts/3');
  });

  // The sections of /accounts/3 that hold a round or square shape with one icon (AD-28).
  for (const section of [
    'app-needs-attention',
    'app-policy-cards',
    'app-account-status',
    'app-compliance',
    'app-recommendations',
    'app-winnability-factors',
    'app-policies-table',
  ]) {
    test(`AC-UI-11 AC-TEST-06 ${section} marks its badges`, async ({ page }) => {
      await page.goto('/accounts/3');
      await page.getByRole('heading', { level: 1, name: 'Maritime Logistics Corp' }).waitFor();
      await revealDeferredSections(page);

      await expect(page.locator(`${section} [data-check="badge"]`).first()).toBeAttached();
    });
  }

  // The row-action buttons are round outlined icon buttons: each draws its icon in a circle.
  for (const section of ['app-work-queue', 'app-my-accounts']) {
    test(`AC-UI-11 AC-TEST-06 ${section} marks the badge of each row's actions button`, async ({
      page,
    }) => {
      await page.goto('/dashboard');
      await page.getByRole('heading', { name: 'Quick actions' }).waitFor();

      await expect(page.locator(`${section} app-menu [data-check="badge"]`).first()).toBeAttached();
    });
  }

  test("AC-UI-11 AC-TEST-06 app-policies-table marks the badge of each row's actions button", async ({
    page,
  }) => {
    await page.goto('/accounts/3');
    await page.getByRole('heading', { level: 1, name: 'Maritime Logistics Corp' }).waitFor();
    await revealDeferredSections(page);

    await expect(
      page.locator('app-policies-table app-menu [data-check="badge"]').first(),
    ).toBeAttached();
  });
});
