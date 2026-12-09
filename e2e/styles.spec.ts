import { expect, test, type Page } from '@playwright/test';

import { checkPage } from './support/page-checks';
import { expectCssVariable, hexToCss } from './support/tokens';

/** Adds an element to the page's body and returns nothing: tests then query it by id. */
async function addToBody(page: Page, html: string): Promise<void> {
  await page.evaluate((markup) => {
    document.body.insertAdjacentHTML('beforeend', markup);
  }, html);
}

test.describe('theme and global styles', () => {
  test('AC-UI-10 the body text uses Manrope, and the font is loaded', async ({ page }) => {
    await page.goto('/dashboard');
    const family = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
    expect(family.split(',')[0]?.trim().replace(/["']/g, '')).toBe('Manrope');
    const loaded = await page.evaluate(async () => {
      await document.fonts.load('400 16px Manrope');
      await document.fonts.ready;
      return [...document.fonts].some((f) => f.family === 'Manrope' && f.status === 'loaded');
    });
    expect(loaded, 'a Manrope @font-face is loaded').toBe(true);
  });

  test('AC-UI-01 the motion values of the theme are defined', async ({ page }) => {
    await page.goto('/dashboard');
    await expectCssVariable(page, '--ease-soft', 'cubic-bezier(0.22, 1, 0.36, 1)');
    await expectCssVariable(page, '--duration-150', '150ms');
    await expectCssVariable(page, '--duration-200', '200ms');
    await expectCssVariable(page, '--duration-300', '300ms');
  });

  test('AC-UI-01 the layout tokens are Tailwind utilities', async ({ page }) => {
    await page.goto('/dashboard');
    await addToBody(
      page,
      '<div id="layout" class="h-nav-tab ml-content-x w-content" style="position:absolute"></div>',
    );
    const layout = page.locator('#layout');
    await expect(layout).toHaveCSS('width', '1657px');
    await expect(layout).toHaveCSS('margin-left', '137px');
    await expect(layout).toHaveCSS('height', '48px');
  });

  test('AC-UI-06 a bare transition utility uses the soft easing and a theme duration', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    await addToBody(page, '<div id="fade" class="transition-opacity">x</div>');
    const fade = page.locator('#fade');
    await expect(fade).toHaveCSS('transition-timing-function', 'cubic-bezier(0.22, 1, 0.36, 1)');
    await expect(fade).toHaveCSS('transition-duration', '0.2s');
  });

  test('AC-UI-01 the page background is the page colour with the glow and the shade', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    const body = page.locator('body');
    await expect(body).toHaveCSS('background-color', hexToCss('#121622'));
    const image = await body.evaluate((el) => getComputedStyle(el).backgroundImage);
    expect(image.match(/radial-gradient/g) ?? [], 'a glow and a shade').toHaveLength(2);
    // color-mix(in srgb, #5A89D7 20%, transparent) is reported in the color() form (90/255, 137/255, 215/255).
    expect(image).toContain('color(srgb 0.352941 0.537255 0.843137 / 0.2)');
    expect(image).toContain('rgb(7, 9, 13)');
  });

  test('AC-UI-03 every scrollable element uses the theme scrollbar', async ({ page }) => {
    await page.goto('/dashboard');
    await addToBody(
      page,
      '<div id="scroller" style="height:40px;overflow:auto"><div style="height:400px">tall</div></div>',
    );
    const scroller = page.locator('#scroller');
    const colors = `${hexToCss('#313B54')} ${hexToCss('#0C0F17')}`;
    await expect(scroller).toHaveCSS('scrollbar-color', colors);
    await expect(page.locator('html')).toHaveCSS('scrollbar-color', colors);
    const thumb = await scroller.evaluate(
      (el) => getComputedStyle(el, '::-webkit-scrollbar-thumb').backgroundColor,
    );
    expect(thumb).toBe(hexToCss('#313B54'));
    const track = await scroller.evaluate(
      (el) => getComputedStyle(el, '::-webkit-scrollbar-track').backgroundColor,
    );
    expect(track).toBe(hexToCss('#0C0F17'));
  });

  test('AC-A11Y-02 a keyboard-focused button shows a visible focus ring', async ({ page }) => {
    await page.goto('/dashboard');
    // First in the body, so one Tab reaches it whatever the page itself holds.
    await page.evaluate(() => {
      document.body.insertAdjacentHTML(
        'afterbegin',
        '<button id="probe" type="button">Probe</button>',
      );
    });
    await page.keyboard.press('Tab');
    const probe = page.locator('#probe');
    await expect(probe).toBeFocused();
    await expect(probe).toHaveCSS('outline-style', 'solid');
    await expect(probe).toHaveCSS('outline-width', '2px');
    await expect(probe).toHaveCSS('outline-color', hexToCss('#3B82F6'));
  });

  test('AC-A11Y-02 a mouse click does not draw the focus ring', async ({ page }) => {
    await page.goto('/dashboard');
    await addToBody(page, '<button id="probe" type="button">Probe</button>');
    await page.locator('#probe').click();
    await expect(page.locator('#probe')).toHaveCSS('outline-style', 'none');
  });

  test('AC-UI-09 with reduced motion, no transition or animation runs', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/dashboard');
    await addToBody(
      page,
      '<div id="mover" style="transition:opacity 300ms ease;animation:spin 2s infinite">x</div>',
    );
    const mover = page.locator('#mover');
    await expect(mover).toHaveCSS('transition-duration', '0s');
    await expect(mover).toHaveCSS('animation-name', 'none');
  });

  test('AC-UI-09 without the reduced-motion preference, transitions are left alone', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/dashboard');
    await addToBody(page, '<div id="mover" style="transition:opacity 300ms ease">x</div>');
    await expect(page.locator('#mover')).toHaveCSS('transition-duration', '0.3s');
  });
});

test.describe('page checks', () => {
  test('AC-A11Y-10 AC-A11Y-11 AC-UI-03 the Not built page passes checkPage', async ({ page }) => {
    await checkPage(page, '/brokers', { noCards: true });
  });

  test('AC-A11Y-10 checkPage fails on a critical axe violation', async ({ page }) => {
    await page.route('**/__fixture/axe', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><html lang="en"><head><title>t</title></head><body><main><h1>t</h1><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw="></main></body></html>',
      }),
    );
    await expect(checkPage(page, '/__fixture/axe')).rejects.toThrow(/image-alt/);
  });

  test('AC-A11Y-11 checkPage fails when a name omits the visible text', async ({ page }) => {
    await page.route('**/__fixture/name', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><html lang="en"><head><title>t</title></head><body><main><h1>t</h1><button aria-label="Close">Save</button></main></body></html>',
      }),
    );
    await expect(checkPage(page, '/__fixture/name')).rejects.toThrow(/label-content-name-mismatch/);
  });

  test('AC-A11Y-10 checkPage ignores the color-contrast rule', async ({ page }) => {
    await page.route('**/__fixture/contrast', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><html lang="en"><head><title>t</title></head><body><main><h1 style="color:#777;background:#888">Low contrast</h1></main></body></html>',
      }),
    );
    await checkPage(page, '/__fixture/contrast', { noCards: true });
  });

  test('AC-UI-03 checkPage fails when a page scrolls horizontally', async ({ page }) => {
    await page.route('**/__fixture/wide', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><html lang="en"><head><title>t</title></head><body><main><h1>t</h1><div style="width:3000px">wide</div></main></body></html>',
      }),
    );
    await expect(checkPage(page, '/__fixture/wide')).rejects.toThrow(/horizontally/);
  });
});
