// T-46: the page transition (AD-29): it runs on a page change and is skipped for query-param
// changes, routed dialogs, reduced motion and browsers without View Transitions.

import { expect, test, type Page } from '@playwright/test';

/** What the spy in the page records for each `document.startViewTransition` call. */
interface TransitionRecord {
  skipped: boolean;
  finished: boolean;
  /** The view-transition animations running when the transition became ready. */
  animations: AnimationRecord[];
}

interface AnimationRecord {
  pseudoElement: string;
  properties: string[];
  durationMs: number;
  easing: string;
}

declare global {
  interface Window {
    pageTransitions?: TransitionRecord[];
  }
}

const ACCOUNT_NAME = 'Alliance Healthcare Systems';

/** Wraps `document.startViewTransition` before the app starts, so each call is recorded. */
async function spyOnTransitions(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const original = document.startViewTransition.bind(document);
    const records: TransitionRecord[] = [];
    window.pageTransitions = records;
    document.startViewTransition = (update) => {
      const transition = original(update);
      const record: TransitionRecord = { skipped: false, finished: false, animations: [] };
      transition.ready.then(
        () => {
          const effects = document
            .getAnimations()
            .map((animation) => animation.effect)
            .filter((effect) => effect instanceof KeyframeEffect)
            .filter((effect) => effect.pseudoElement?.startsWith('::view-transition'));
          record.animations = effects.map((effect) => {
            const timing = effect.getTiming();
            return {
              pseudoElement: effect.pseudoElement ?? '',
              properties: Object.keys(effect.getKeyframes()[0] ?? {}).filter(
                (key) => !['offset', 'easing', 'composite', 'computedOffset'].includes(key),
              ),
              durationMs: Number(timing.duration),
              // A CSS animation's timing function sits on its keyframes, not on its timing.
              easing: effect.getKeyframes()[0]?.easing ?? '',
            };
          });
        },
        () => undefined,
      );
      const skip = transition.skipTransition.bind(transition);
      transition.skipTransition = () => {
        record.skipped = true;
        skip();
      };
      transition.finished.then(
        () => {
          record.finished = true;
        },
        () => undefined,
      );
      records.push(record);
      return transition;
    };
  });
}

async function removeViewTransitions(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Object.defineProperty(document, 'startViewTransition', { value: undefined });
  });
}

async function transitions(page: Page): Promise<TransitionRecord[]> {
  return page.evaluate(() => window.pageTransitions ?? []);
}

/**
 * In development Angular's router logs a skipped transition as `console.error`: the browser
 * rejects the transition's `ready` promise with this AbortError. A skip is intended, so only
 * that message is left out; any other console or page error still counts.
 */
const SKIPPED_TRANSITION_LOG = 'AbortError: Transition was skipped';

function collectConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().startsWith(SKIPPED_TRANSITION_LOG)) {
      errors.push(message.text());
    }
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

async function openAccountPage(page: Page): Promise<void> {
  await page.getByRole('link', { name: ACCOUNT_NAME }).click();
  await expect(page.getByRole('heading', { level: 1, name: ACCOUNT_NAME })).toBeVisible();
}

async function backToDashboard(page: Page): Promise<void> {
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Dashboard' })
    .click();
  await expect(page.getByRole('searchbox', { name: 'Search my accounts' })).toBeVisible();
}

test.describe('the page transition', () => {
  test('AC-UI-13 going from the Dashboard to an Account page starts a transition and runs it to the end', async ({
    page,
  }) => {
    await spyOnTransitions(page);
    await page.goto('/dashboard');
    expect(await transitions(page)).toHaveLength(0);

    await openAccountPage(page);

    await expect.poll(async () => (await transitions(page))[0]?.finished).toBe(true);
    const [first, ...others] = await transitions(page);
    expect(first?.skipped).toBe(false);
    expect(others).toHaveLength(0);
  });

  test('AC-UI-13 from a scrolled Dashboard only the old and new page images animate, on opacity and transform, in 200 ms', async ({
    page,
  }) => {
    await spyOnTransitions(page);
    await page.goto('/dashboard');
    await expect(page.getByRole('link', { name: ACCOUNT_NAME })).toBeVisible();
    await page.evaluate(() => {
      window.scrollTo(0, 500);
    });
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

    await openAccountPage(page);

    await expect.poll(async () => (await transitions(page))[0]?.finished).toBe(true);
    const animations = (await transitions(page))[0]?.animations ?? [];
    expect(animations.map((animation) => animation.pseudoElement).sort()).toEqual([
      '::view-transition-new(page)',
      '::view-transition-old(page)',
    ]);
    for (const animation of animations) {
      expect(animation.properties.sort()).toEqual(['opacity', 'transform']);
      expect(animation.durationMs).toBe(200);
      expect(animation.easing).toBe('cubic-bezier(0.22, 1, 0.36, 1)');
    }
  });

  test('AC-UI-14 a My accounts filter change skips the transition', async ({ page }) => {
    await spyOnTransitions(page);
    await page.goto('/dashboard');

    await page.getByRole('searchbox', { name: 'Search my accounts' }).fill('alliance');
    await expect(page).toHaveURL(/q=alliance/);

    const records = await transitions(page);
    expect(records.length).toBeGreaterThan(0);
    expect(records.every((record) => record.skipped)).toBe(true);
  });

  test('AC-UI-14 opening the account dialog skips the transition', async ({ page }) => {
    await spyOnTransitions(page);
    await page.goto('/dashboard');

    await page.getByRole('button', { name: '+ New' }).click();
    await expect(page.getByRole('dialog', { name: 'New account' })).toBeVisible();

    const records = await transitions(page);
    expect(records).toHaveLength(1);
    expect(records[0]?.skipped).toBe(true);
  });

  test('AC-UI-14 the header and the navigation bar are not part of the transition', async ({
    page,
  }) => {
    await page.goto('/dashboard');

    for (const landmark of [
      page.getByRole('banner'),
      page.getByRole('navigation', { name: 'Main navigation' }),
    ]) {
      const name = await landmark.first().evaluate((el) => getComputedStyle(el).viewTransitionName);
      expect(name).toBe('none');
    }
    const root = await page.evaluate(
      () => getComputedStyle(document.documentElement).viewTransitionName,
    );
    expect(root).toBe('none');
    const pageName = await page
      .getByRole('main')
      .locator('> *')
      .first()
      .evaluate((el) => getComputedStyle(el).viewTransitionName);
    expect(pageName).toBe('page');
  });

  for (const reducedMotion of ['reduce', 'no-preference'] as const) {
    test(`AC-UI-15 Dashboard, Account page, Dashboard works with reduced motion ${reducedMotion}`, async ({
      page,
    }) => {
      const errors = collectConsoleErrors(page);
      await page.emulateMedia({ reducedMotion });
      await spyOnTransitions(page);
      await page.goto('/dashboard');

      await openAccountPage(page);
      await backToDashboard(page);

      const records = await transitions(page);
      expect(records).toHaveLength(2);
      expect(records.every((record) => record.skipped)).toBe(reducedMotion === 'reduce');
      expect(errors).toEqual([]);
    });
  }

  test('AC-UI-15 in a browser without View Transitions pages switch with no error', async ({
    page,
  }) => {
    const errors = collectConsoleErrors(page);
    await removeViewTransitions(page);
    await page.goto('/dashboard');

    await openAccountPage(page);
    await backToDashboard(page);

    expect(errors).toEqual([]);
  });
});
