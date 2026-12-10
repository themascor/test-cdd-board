// T-55: the skeleton check and the slowed API, proven on fixtures and the real Mock API
// (AC-TEST-10, AD-40). No page of the app is checked here.

import { expect, test } from '@playwright/test';

import { checkSkeletons } from './support/skeleton-check';
import { slowApi } from './support/slow-api';

const CARD = '#1b2438';
const BLOCK = '#313b54';

/** A loading section named `name` whose skeleton card is `card` and whose blocks are `block`. */
function loadingSection(name: string, card: string, block: string): string {
  return `<section data-loading-section="${name}">
    <div data-skeleton style="background:${card};height:80px">
      <div data-skeleton-block style="background:${block};height:10px"></div>
      <div data-skeleton-block style="background:${block};height:10px"></div>
    </div></section>`;
}

function pageHtml(body: string): string {
  return `<!doctype html><html lang="en"><head><title>t</title></head><body><main><h1>t</h1>${body}</main></body></html>`;
}

test.describe('the skeleton check', () => {
  test('AC-TEST-10 passes for blocks whose colour differs from their card', async ({ page }) => {
    await page.setContent(
      pageHtml(
        loadingSection('work-queue', CARD, BLOCK) + loadingSection('my-accounts', CARD, BLOCK),
      ),
    );

    await checkSkeletons(page, ['work-queue', 'my-accounts']);
  });

  test('AC-TEST-10 fails for blocks coloured like their card, naming the section', async ({
    page,
  }) => {
    await page.setContent(
      pageHtml(
        loadingSection('work-queue', CARD, BLOCK) + loadingSection('my-accounts', CARD, CARD),
      ),
    );

    await expect(checkSkeletons(page, ['work-queue', 'my-accounts'])).rejects.toThrow(
      /"my-accounts".*coloured like its card/s,
    );
  });

  test('AC-TEST-10 fails for a named section that never shows a skeleton, naming the section', async ({
    page,
  }) => {
    await page.setContent(
      pageHtml(
        loadingSection('work-queue', CARD, BLOCK) +
          '<section data-loading-section="market-intelligence"><p>Loaded</p></section>',
      ),
    );

    await expect(checkSkeletons(page, ['work-queue', 'market-intelligence'], 500)).rejects.toThrow(
      /"market-intelligence".*never showed a skeleton/s,
    );
  });

  test('AC-TEST-10 fails for a named section the page does not have, naming the section', async ({
    page,
  }) => {
    await page.setContent(pageHtml(loadingSection('work-queue', CARD, BLOCK)));

    await expect(checkSkeletons(page, ['portfolio-goals'], 500)).rejects.toThrow(
      /"portfolio-goals".*never showed a skeleton/s,
    );
  });
});

test.describe('the slowed API', () => {
  const DELAY_MS = 800;
  const URL = '/api/accounts?_limit=3';

  test('AC-TEST-10 delays a GET by at least its delay and still returns the Mock API body', async ({
    page,
    request,
  }) => {
    const direct = (await (await request.get(URL)).json()) as unknown;
    await page.goto('/');
    await slowApi(page, DELAY_MS);

    const { elapsed, status, body } = await page.evaluate(async (url) => {
      const started = performance.now();
      const response = await fetch(url);
      return {
        elapsed: performance.now() - started,
        status: response.status,
        body: (await response.json()) as unknown,
      };
    }, URL);

    expect(elapsed).toBeGreaterThanOrEqual(DELAY_MS);
    expect(status).toBe(200);
    expect(body).toEqual(direct);
  });
});
