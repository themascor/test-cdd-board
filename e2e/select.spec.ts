import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

import { expect, test, type Locator, type Page } from '@playwright/test';

import { expectColor, expectRadius } from './support/tokens';

// The select and the field error are shared blocks no page shows yet, so these tests build a
// small host page (e2e/select-host/) with the app's own styles, serve it from a fake origin
// and drive it in a real browser.
const HOST = 'http://select-host.test';
let site = '';

test.beforeAll(async () => {
  test.setTimeout(180_000);
  site = mkdtempSync(join(tmpdir(), 'select-host-'));
  await promisify(execFile)('npx', [
    'ng',
    'build',
    '--configuration',
    'development',
    '--browser',
    'e2e/select-host/main.ts',
    '--ts-config',
    'e2e/select-host/tsconfig.json',
    '--index',
    'e2e/select-host/index.html',
    '--output-path',
    site,
  ]);
});

test.afterAll(() => {
  rmSync(site, { recursive: true, force: true });
});

test.beforeEach(async ({ page }) => {
  await page.route(`${HOST}/**`, async (route) => {
    const { pathname } = new URL(route.request().url());
    const file = join(site, 'browser', pathname === '/' ? 'index.html' : pathname);
    if (existsSync(file)) await route.fulfill({ path: file });
    else await route.fulfill({ status: 404 });
  });
  await page.goto(`${HOST}/`);
});

function combobox(page: Page): Locator {
  return page.getByRole('combobox', { name: 'Status' });
}

test('AC-A11Y-05 the keys open the list, move over the options, pick one and close it', async ({
  page,
}) => {
  const trigger = combobox(page);
  await trigger.focus();

  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('listbox')).toBeVisible();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  const options = page.getByRole('option');
  await expect(options).toHaveText(['All', 'Active', 'Under review', 'Closed']);
  await expect(trigger).toHaveAttribute(
    'aria-activedescendant',
    (await options.first().getAttribute('id')) ?? '',
  );

  // The second option is disabled, so ArrowDown skips it.
  await page.keyboard.press('ArrowDown');
  await expect(trigger).toHaveAttribute(
    'aria-activedescendant',
    (await options.nth(2).getAttribute('id')) ?? '',
  );
  await page.keyboard.press('Enter');
  await expect(page.getByRole('listbox')).toBeHidden();
  await expect(trigger).toContainText('Under review');
  await expect(trigger).toBeFocused();

  await page.keyboard.press('ArrowUp');
  await expect(page.getByRole('option', { name: 'Under review' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.keyboard.press('Escape');
  await expect(page.getByRole('listbox')).toBeHidden();
  await expect(trigger).toBeFocused();

  await page.keyboard.press('End');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('End');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('listbox')).toBeHidden();
  await expect(trigger).toContainText('Closed');
  await expect(page.getByRole('button', { name: 'Save' })).toBeFocused();
});

test('AC-UI-04 the select is a token-styled button and list, not the OS-default select', async ({
  page,
}) => {
  const trigger = combobox(page);
  await expect(page.locator('select')).toHaveCount(0);
  await expectColor(trigger, 'background-color', '#1E2233');
  await expectColor(trigger, 'border-top-color', '#313B54');
  await expectColor(trigger, 'color', '#E5E7EB');
  await expectRadius(trigger, 14);

  // Reached by keyboard, it shows the focus ring.
  await page.keyboard.press('Tab');
  await expect(trigger).toBeFocused();
  await expectColor(trigger, 'outline-color', '#3B82F6');

  await trigger.click();
  const list = page.getByRole('listbox');
  await expect(list).toBeVisible();
  await expectColor(list, 'background-color', '#252A3D');
  await expectColor(list, 'border-top-color', '#313B54');
  await expectRadius(list, 14);
});

test('AC-UI-07 the message slides and fades in, and fades and collapses out before it leaves the page', async ({
  page,
}) => {
  // Slows the motion down so the test can look at it while it runs.
  await page.addStyleTag({ content: ':root { --duration-200: 2s; }' });
  const message = page.getByText('Choose a status.');
  const animations = () =>
    message.evaluate((el) =>
      (el.parentElement ?? el).getAnimations().map((a) => (a as CSSAnimation).animationName),
    );

  await page.getByRole('button', { name: 'Save' }).click();
  await expect(message).toBeVisible();
  expect((await animations()).join(' ')).toContain('field-error-in');

  await combobox(page).click();
  await page.getByRole('option', { name: 'Closed' }).click();
  // The element stays on the page while its leave animation runs, and goes when it ends.
  await expect.poll(async () => (await animations()).join(' ')).toContain('field-error-out');
  await expect(message).toBeAttached();
  await expect(message).toBeHidden();
});

test('AC-UI-06 the option list fades and slides in with the theme easing', async ({ page }) => {
  // Slows the motion down so the test can look at it while it runs.
  await page.addStyleTag({ content: ':root { --duration-150: 2s; }' });

  await combobox(page).click();

  const list = page.getByRole('listbox');
  await expect(list).toBeVisible();
  const animations = await list.evaluate((el) =>
    el.getAnimations().map((animation) => {
      const effect = animation.effect as KeyframeEffect;
      const ignored = new Set(['offset', 'easing', 'composite', 'computedOffset']);
      return {
        name: (animation as CSSAnimation).animationName,
        properties: effect
          .getKeyframes()
          .flatMap((k) => Object.keys(k).filter((key) => !ignored.has(key))),
        easing: effect.getKeyframes()[0]?.easing,
      };
    }),
  );
  expect(animations.map((a) => a.name).join(' ')).toContain('select-list-in');
  expect(new Set(animations.flatMap((a) => a.properties))).toEqual(
    new Set(['opacity', 'transform']),
  );
  expect(animations[0]?.easing).toBe('cubic-bezier(0.22, 1, 0.36, 1)');

  // Closing fades the list out before it leaves the page.
  await page.keyboard.press('Escape');
  await expect(list).toBeAttached();
  await expect(list).toBeHidden();
});
