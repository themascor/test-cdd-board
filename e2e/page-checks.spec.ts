import { expect, test } from '@playwright/test';

import { checkBadges, checkCards, checkPage, revealDeferredSections } from './support/page-checks';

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

/** A page with one 200 px wide card (`data-check="card"`) holding `inner`. */
function cardHtml(inner: string): string {
  return `<!doctype html><html lang="en"><head><title>t</title></head><body><main><h1>t</h1>
    <section data-check="card" style="box-sizing:border-box;width:200px;border:1px solid #888;padding:8px;font:16px sans-serif">${inner}</section>
    </main></body></html>`;
}

const LONG_LABEL = 'A label that is much longer than its card';

test.describe('the card check', () => {
  test('AC-TEST-05 fails for a label that overflows its card, naming the page, the width, the card and the text', async ({
    page,
  }) => {
    await page.setContent(cardHtml(`<span style="white-space:nowrap">${LONG_LABEL}</span>`));

    await expect(checkCards(page, '/fixture/card')).rejects.toThrow(
      /\/fixture\/card.*1920 px.*card.*section.*A label that is much longer/s,
    );
  });

  test('AC-TEST-05 fails for an icon that overflows its card', async ({ page }) => {
    await page.setContent(
      cardHtml(
        '<svg width="24" height="24" viewBox="0 0 24 24" style="margin-left:190px"><circle cx="12" cy="12" r="6"/></svg>',
      ),
    );

    await expect(checkCards(page, '/fixture/card')).rejects.toThrow(/\/fixture\/card.*icon/s);
  });

  test('AC-TEST-05 passes for text that fits, however many lines it wraps to', async ({ page }) => {
    await page.setContent(cardHtml(LONG_LABEL));

    await checkCards(page, '/fixture/card');
  });

  test('AC-TEST-05 passes for text clipped by a scroll container inside the card', async ({
    page,
  }) => {
    await page.setContent(
      cardHtml(
        `<div style="overflow-x:auto;width:100%"><span style="white-space:nowrap">${LONG_LABEL}</span></div>`,
      ),
    );

    await checkCards(page, '/fixture/card');
  });

  test('AC-TEST-05 passes for text cut with an ellipsis', async ({ page }) => {
    await page.setContent(
      cardHtml(
        `<div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${LONG_LABEL}</div>`,
      ),
    );

    await checkCards(page, '/fixture/card');
  });

  test('AC-TEST-05 passes for text outside any card and for an overlay', async ({ page }) => {
    await page.setContent(`<!doctype html><html lang="en"><head><title>t</title></head><body><main>
      <h1 style="white-space:nowrap;margin-left:1800px">${LONG_LABEL}</h1>
      <section data-check="card" style="width:200px;height:40px;border:1px solid #888">ok</section>
      <div class="cdk-overlay-container"><div style="position:fixed;left:150px;top:10px;white-space:nowrap">${LONG_LABEL}</div></div>
      </main></body></html>`);

    await checkCards(page, '/fixture/card');
  });

  test('AC-TEST-05 fails for a page with no marked card', async ({ page }) => {
    await page.setContent(
      '<!doctype html><html lang="en"><body><main><h1>t</h1></main></body></html>',
    );

    await expect(checkCards(page, '/fixture/none')).rejects.toThrow(/\/fixture\/none.*no .*card/s);
  });

  test('AC-TEST-05 checkPage runs the card check', async ({ page }) => {
    await page.route('**/__fixture/card', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: cardHtml(`<span style="white-space:nowrap">${LONG_LABEL}</span>`),
      }),
    );

    await expect(checkPage(page, '/__fixture/card')).rejects.toThrow(/card/);
  });
});

test.describe('a page with no card', () => {
  test('AC-TEST-05 checkPage fails for it, unless the page says it has no card', async ({
    page,
  }) => {
    await page.route('**/__fixture/plain', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><html lang="en"><head><title>t</title></head><body><main><h1>t</h1></main></body></html>',
      }),
    );

    await expect(checkPage(page, '/__fixture/plain')).rejects.toThrow(/no marked card/);
    await checkPage(page, '/__fixture/plain', { noCards: true });
  });
});

test.describe('the cards of the pages', () => {
  test('AC-TEST-05 every text and icon on /dashboard stays inside its card at 768, 1280 and 1920 px', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    await page.getByRole('heading', { name: 'Quick actions' }).waitFor();

    await checkCards(page, '/dashboard');
  });

  test('AC-TEST-05 every text and icon on /accounts/3 stays inside its card at 768, 1280 and 1920 px', async ({
    page,
  }) => {
    await page.goto('/accounts/3');
    await page.getByRole('heading', { level: 1, name: 'Maritime Logistics Corp' }).waitFor();

    await checkCards(page, '/accounts/3');
  });

  for (const section of [
    'app-work-queue',
    'app-my-accounts',
    'app-market-intelligence',
    'app-quick-actions',
    'app-portfolio-goals',
  ]) {
    test(`AC-TEST-05 ${section} marks its cards`, async ({ page }) => {
      await page.goto('/dashboard');
      await page.getByRole('heading', { name: 'Quick actions' }).waitFor();
      await revealDeferredSections(page);

      await expect(page.locator(`${section} [data-check="card"]`).first()).toBeAttached();
    });
  }

  for (const section of [
    'app-account-status',
    'app-compliance',
    'app-needs-attention',
    'app-policy-cards',
    'app-performance-metrics',
    'app-policies-table',
    'app-account-details',
    'app-winnability-summary',
    'app-recommendations',
    'app-winnability-factors',
    'app-communication',
    'app-message-card',
  ]) {
    test(`AC-TEST-05 ${section} marks its cards`, async ({ page }) => {
      await page.goto('/accounts/3');
      await page.getByRole('heading', { level: 1, name: 'Maritime Logistics Corp' }).waitFor();
      await revealDeferredSections(page);

      await expect(page.locator(`${section} [data-check="card"]`).first()).toBeAttached();
    });
  }
});
