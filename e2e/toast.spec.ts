import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** The part of Angular's dev-mode debug API (`window.ng`) these tests use. */
interface NgDebug {
  getComponent: (element: Element) => { service: { show: (key: string, kind: string) => number } };
}

type Kind = 'info' | 'success' | 'error';

/** Shows a toast through the app's own ToastService, reached from the toast host component. */
async function showToast(page: Page, messageKey: string, kind: Kind = 'info'): Promise<void> {
  await page.evaluate(
    ([key, toastKind]) => {
      const { ng } = window as unknown as { ng: NgDebug };
      const host = document.querySelector('app-toast-host');
      if (!host) throw new Error('no toast host in the page');
      ng.getComponent(host).service.show(key, toastKind);
    },
    [messageKey, kind] as const,
  );
}

const NOT_AVAILABLE = 'Not available in this demo';

test.beforeEach(async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('AC-UI-08 AC-A11Y-08 a toast slides and fades in inside the polite live region', async ({
  page,
}) => {
  await showToast(page, 'common.toast.notAvailable');

  const toast = page.locator('app-toast', { hasText: NOT_AVAILABLE });
  await expect(toast).toBeVisible();
  await expect(page.getByRole('region', { name: 'Notifications' })).toHaveAttribute(
    'aria-live',
    'polite',
  );
  await expect(page.getByRole('region', { name: 'Notifications' }).locator(toast)).toHaveCount(1);

  // The enter animation changes opacity and transform and ends on the resting values.
  const frames = await toast.evaluate(
    (el) =>
      new Promise<{ opacity: number; moved: boolean }[]>((resolve) => {
        const samples: { opacity: number; moved: boolean }[] = [];
        const started = performance.now();
        const sample = () => {
          const style = getComputedStyle(el);
          samples.push({ opacity: Number(style.opacity), moved: style.transform !== 'none' });
          if (performance.now() - started < 500) requestAnimationFrame(sample);
          else resolve(samples);
        };
        sample();
      }),
  );
  expect(Math.min(...frames.map((frame) => frame.opacity))).toBeLessThan(1);
  expect(frames.some((frame) => frame.moved)).toBe(true);
  expect(frames.at(-1)).toEqual({ opacity: 1, moved: false });
});

test('AC-UI-08 AC-A11Y-08 an error toast is an alert', async ({ page }) => {
  await showToast(page, 'common.dataState.error', 'error');

  const alert = page.getByRole('alert').filter({ hasText: 'Something went wrong. Try again.' });
  await expect(alert).toBeVisible();
  await expect(page.getByRole('region', { name: 'Notifications' }).getByRole('alert')).toHaveCount(
    0,
  );
});

test('AC-UI-08 a toast dismisses itself after 5 s', async ({ page }) => {
  await showToast(page, 'common.toast.notAvailable');
  const toast = page.locator('app-toast', { hasText: NOT_AVAILABLE });

  await expect(toast).toBeVisible();
  await page.waitForTimeout(4000);
  await expect(toast).toBeVisible();

  await expect(toast).toHaveCount(0, { timeout: 3000 });
});

test('AC-UI-08 the close button fades the toast out before it leaves the page', async ({
  page,
}) => {
  await showToast(page, 'common.toast.notAvailable');
  const toast = page.locator('app-toast', { hasText: NOT_AVAILABLE });
  await expect(toast).toBeVisible();
  await page.waitForTimeout(500); // past the enter animation

  const leaving = await toast.evaluate(
    (el) =>
      new Promise<{ opacities: number[]; lasted: number }>((resolve) => {
        const opacities: number[] = [];
        const started = performance.now();
        const sample = () => {
          if (!el.isConnected) {
            resolve({ opacities, lasted: performance.now() - started });
            return;
          }
          opacities.push(Number(getComputedStyle(el).opacity));
          requestAnimationFrame(sample);
        };
        el.querySelector('button')?.click();
        sample();
      }),
  );

  // It faded through partial opacities, and the leave took time, so it didn't vanish at once.
  expect(Math.min(...leaving.opacities)).toBeLessThan(0.5);
  expect(leaving.lasted).toBeGreaterThan(100);
  expect(leaving.lasted).toBeLessThan(400);
  await expect(toast).toHaveCount(0);
});

test('AC-UI-08 the remaining toasts glide into place when one leaves', async ({ page }) => {
  await showToast(page, 'common.toast.notAvailable');
  await showToast(page, 'common.toast.close');
  await showToast(page, 'common.dataState.retry');
  const first = page.locator('app-toast', { hasText: NOT_AVAILABLE });
  const third = page.locator('app-toast', { hasText: 'Retry' });
  await expect(third).toBeVisible();
  await page.waitForTimeout(500); // past the enter animations

  const tops = await third.evaluate(
    (el) =>
      new Promise<{ before: number; samples: number[]; after: number }>((resolve) => {
        const top = () => el.getBoundingClientRect().top;
        const before = top();
        const samples: number[] = [];
        const first = document.querySelector('app-toast');
        first?.querySelector('button')?.click();
        const started = performance.now();
        const sample = () => {
          samples.push(top());
          if (performance.now() - started < 1000) requestAnimationFrame(sample);
          else resolve({ before, samples, after: top() });
        };
        sample();
      }),
  );

  await expect(first).toHaveCount(0);
  expect(tops.after).toBeLessThan(tops.before);
  // Some frame is strictly between where the toast was and where it ends: it moved smoothly,
  // instead of jumping from one to the other.
  const between = tops.samples.filter((top) => top < tops.before - 1 && top > tops.after + 1);
  expect(between.length).toBeGreaterThan(2);
});

test('AC-UI-08 AC-UI-09 with reduced motion a toast still appears and still leaves', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await showToast(page, 'common.toast.notAvailable');
  const toast = page.locator('app-toast', { hasText: NOT_AVAILABLE });
  await expect(toast).toBeVisible();
  // No enter animation runs, so the toast is fully opaque and in place at once.
  await expect(toast).toHaveCSS('animation-name', 'none');
  await expect(toast).toHaveCSS('opacity', '1');

  await toast.getByRole('button', { name: 'Close notification' }).click();

  await expect(toast).toHaveCount(0);
});

test('AC-A11Y-08 AC-A11Y-03 the page with toasts showing has no serious axe violation', async ({
  page,
}) => {
  await showToast(page, 'common.toast.notAvailable');
  await showToast(page, 'common.dataState.error', 'error');
  await expect(page.locator('app-toast')).toHaveCount(2);

  // DEC-34: the designs' own colours are kept, so the contrast rule is off.
  const results = await new AxeBuilder({ page }).disableRules(['color-contrast']).analyze();

  const serious = results.violations.filter(
    (violation) => violation.impact === 'serious' || violation.impact === 'critical',
  );
  expect(serious.map((violation) => violation.id)).toEqual([]);
});
