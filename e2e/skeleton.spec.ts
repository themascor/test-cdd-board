// T-55: the skeleton's shimmer runs with no motion preference and stays off under reduced motion
// (AC-UI-19), on the Dashboard with a slowed API (AD-40).

import { expect, test } from '@playwright/test';

import { slowApi } from './support/slow-api';

const SHIMMER = '[data-skeleton-shimmer]';
const BLOCK = '[data-skeleton-block]';

test.describe('the skeleton shimmer', () => {
  test('AC-UI-19 runs a 1.5 s looping animation of its band with no motion preference', async ({
    page,
  }) => {
    await slowApi(page);
    await page.goto('/dashboard');

    const band = page.locator(SHIMMER).first();
    await expect(band).toBeAttached();
    const animations = await band.evaluate((el) =>
      el.getAnimations().map((animation) => ({
        name: (animation as CSSAnimation).animationName,
        state: animation.playState,
        duration: animation.effect?.getComputedTiming().duration,
        iterations: animation.effect?.getComputedTiming().iterations,
      })),
    );
    expect(animations).toEqual([
      { name: 'shimmer', state: 'running', duration: 1500, iterations: Infinity },
    ]);
  });

  test('AC-UI-19 shows no band under reduced motion, and the blocks stay visible', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await slowApi(page);
    await page.goto('/dashboard');

    await expect(page.locator(BLOCK).first()).toBeVisible();
    await expect(page.locator(SHIMMER)).toHaveCount(0);
    const blockColour = await page
      .locator(BLOCK)
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(blockColour).not.toBe('rgba(0, 0, 0, 0)');
  });
});
