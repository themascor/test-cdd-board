import { expect, type Page, test } from '@playwright/test';

import { checkCards, checkSections } from './support/page-checks';
import { stretchApi } from './support/stretch-api';

/** A page of `body`, which holds the sections under test. */
function pageHtml(body: string): string {
  return `<!doctype html><html lang="en"><head><title>t</title><style>
    body { margin: 0 } .section { display: block; margin: 0; padding: 0 }
  </style></head><body><main><h1>t</h1>${body}</main></body></html>`;
}

/** A marked section with the name `name`, as AD-36 says. */
function section(name: string, style: string, content: string): string {
  return `<section class="section" data-check="section" data-section="${name}" style="${style}">${content}</section>`;
}

test.describe('the section check', () => {
  test('AC-TEST-07 fails for a card that spills past its section over the next one, naming the page, the size and both sections', async ({
    page,
  }) => {
    // The card holds its own text, so the card check passes: the whole card spills past its section.
    const card =
      '<div data-check="card" style="height:400px;background:#ddd"><p style="margin:0">Details</p></div>';
    await page.setContent(
      pageHtml(
        section('account-details', 'height:200px', card) +
          section('communication', 'height:200px', '<p>Messages</p>'),
      ),
    );

    await checkCards(page, '/fixture/spill');
    await expect(checkSections(page, '/fixture/spill')).rejects.toThrow(
      /\/fixture\/spill.*768×1080.*"account-details".*"communication"/s,
    );
  });

  // The sizes of AC-TEST-07, written out: plain widths at 1080 px high, then the iPad sizes.
  const SIZES = [
    [768, 1080],
    [1024, 1080],
    [1280, 1080],
    [1920, 1080],
    [2560, 1080],
    [768, 1024],
    [820, 1180],
    [1024, 1366],
    [1180, 820],
    [1366, 1024],
  ] as const;

  for (const [width, height] of SIZES) {
    test(`AC-TEST-07 fails for a spill that happens only at ${String(width)}×${String(height)}`, async ({
      page,
    }) => {
      const size = `(width: ${String(width)}px) and (height: ${String(height)}px)`;
      const card = `<style>.card { height: 150px } @media ${size} { .card { height: 400px } }</style>
        <div class="card" style="background:#ddd">Details</div>`;
      await page.setContent(
        pageHtml(
          section('account-details', 'height:200px', card) +
            section('communication', 'height:200px', '<p>Messages</p>'),
        ),
      );

      await expect(checkSections(page, '/fixture/size')).rejects.toThrow(
        new RegExp(
          `/fixture/size.*${String(width)}×${String(height)} px.*"account-details".*"communication"`,
          's',
        ),
      );
    });
  }

  test('AC-TEST-07 measures a section that renders only once it is scrolled into view', async ({
    page,
  }) => {
    // A deferred section: its placeholder is swapped for the section when it enters the viewport.
    const lazy = `<div style="height:2000px">spacer</div>
      ${section('account-details', 'height:200px', '<div style="height:400px;background:#ddd">Details</div>')}
      <div data-placeholder="communication" style="height:200px"></div>
      <script>
        const placeholder = document.querySelector('[data-placeholder]');
        new IntersectionObserver((entries, observer) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          observer.disconnect();
          placeholder.outerHTML = ${JSON.stringify(section('communication', 'height:200px', '<p>Messages</p>'))};
        }).observe(placeholder);
      </script>`;
    await page.setContent(pageHtml(lazy));

    await expect(checkSections(page, '/fixture/deferred')).rejects.toThrow(
      /\/fixture\/deferred.*"account-details".*"communication"/s,
    );
  });

  test('AC-TEST-07 passes for content clipped by a scroll container inside a section', async ({
    page,
  }) => {
    const scroller =
      '<div style="height:100px;overflow:auto"><div style="height:800px;background:#ddd">Rows</div></div>';
    await page.setContent(
      pageHtml(
        section('account-details', 'height:200px', scroller) +
          section('communication', 'height:200px', '<p>Messages</p>'),
      ),
    );

    await checkSections(page, '/fixture/scroll');
  });

  for (const overflow of ['hidden', 'auto']) {
    test(`AC-TEST-07 fails for a section with overflow ${overflow} whose content runs past its height`, async ({
      page,
    }) => {
      // DEC-62: a section grows to hold its content, so one that clips or scrolls it is a defect.
      await page.setContent(
        pageHtml(
          section(
            'account-details',
            `height:200px;overflow:${overflow}`,
            '<div style="height:400px;background:#ddd">Details</div>',
          ) + section('communication', 'height:200px', '<p>Messages</p>'),
        ),
      );

      await expect(checkSections(page, `/fixture/clipping-${overflow}`)).rejects.toThrow(
        /"account-details".*"communication"/s,
      );
    });
  }

  test('AC-TEST-07 passes for an overlay outside every section', async ({ page }) => {
    const overlay =
      '<div class="cdk-overlay-container" style="position:fixed;left:0;top:0;width:100%;height:100%">Menu</div>';
    await page.setContent(
      pageHtml(
        section('account-details', 'height:200px', '<p>Details</p>') +
          section('communication', 'height:200px', '<p>Messages</p>') +
          overlay,
      ),
    );

    await checkSections(page, '/fixture/overlay');
  });

  test('AC-TEST-07 passes for sections that touch edge to edge, and for hidden content', async ({
    page,
  }) => {
    const hidden =
      '<div style="display:none;height:900px">gone</div><div style="visibility:hidden;height:900px">gone</div>';
    await page.setContent(
      pageHtml(
        section('account-details', 'height:200px', hidden) +
          section('communication', 'height:200px', '<p>Messages</p>') +
          section('policies-table', 'height:200px', '<p>Policies</p>'),
      ),
    );

    await checkSections(page, '/fixture/touching');
  });

  test('AC-TEST-07 fails for a page with fewer than two marked sections', async ({ page }) => {
    await page.setContent(pageHtml(section('account-details', 'height:200px', '<p>Details</p>')));
    await expect(checkSections(page, '/fixture/one')).rejects.toThrow(
      /\/fixture\/one.*fewer than two/s,
    );

    await page.setContent(pageHtml('<p>No sections</p>'));
    await expect(checkSections(page, '/fixture/none')).rejects.toThrow(
      /\/fixture\/none.*fewer than two/s,
    );
  });
});

/** A new account for a test that writes to one; the test deletes it at the end (AD-25). */
async function createAccount(page: Page): Promise<{ id: number; name: string }> {
  const renewal = new Date();
  renewal.setDate(renewal.getDate() + 2);
  const input = {
    name: 'Stretch Holdings',
    segment: 'Mid-Market',
    status: 'Active',
    line: 'Property',
    broker: 'Aon Risk',
    renewalDate: renewal.toISOString().slice(0, 10),
    premium: 500000,
    ratedPremium: null,
    lossRatio: null,
    appetite: 'Medium',
    triage: 100,
    winnability: 'Medium',
    address: { line1: '1 Test Street', line2: 'Testville, TS 00001' },
    // Five digits, in a range no seeded account and no other e2e test uses.
    accountNumber: String(70000 + Math.floor(Math.random() * 5000)),
    underwriter: 'Kate Johnson',
    stage: 'Submitted',
  };
  const res = await page.request.post('/api/accounts', { data: input });
  expect(res.status(), 'POST /api/accounts').toBe(201);
  return (await res.json()) as { id: number; name: string };
}

/** Opens an empty page on the app's origin, which sends no API request, so `fetch` can use relative URLs. */
async function openOrigin(page: Page): Promise<void> {
  await page.route('**/__fixture/origin', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>origin</title>' }),
  );
  await page.goto('/__fixture/origin');
}

test.describe('the stretched API', () => {
  test('AC-TEST-08 stretchApi triples a list with unique ids and a matching X-Total-Count, and lengthens its text', async ({
    page,
  }) => {
    const url = '/api/accounts?_page=1&_limit=10';
    const plain = (await (await page.request.get(url)).json()) as { name: string }[];
    await stretchApi(page);
    await openOrigin(page);

    const { rows, total } = await page.evaluate(async (path) => {
      const res = await fetch(path);
      return {
        rows: (await res.json()) as { id: number; name: string }[],
        total: res.headers.get('X-Total-Count'),
      };
    }, url);

    expect(rows).toHaveLength(plain.length * 3);
    expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
    expect(total).toBe(
      String(Number((await page.request.get(url)).headers()['x-total-count']) * 3),
    );
    expect(rows[0]?.name.length).toBeGreaterThan(plain[0]?.name.length ?? 0);
  });

  test('AC-TEST-08 stretchApi lengthens the text of a record and triples the lists in it', async ({
    page,
  }) => {
    const get = async (path: string): Promise<Record<string, unknown>> =>
      (await (await page.request.get(path)).json()) as Record<string, unknown>;
    const account = await get('/api/accounts/3');
    const winnability = await get('/api/winnability/3');
    await stretchApi(page);
    await openOrigin(page);

    const fetched = await page.evaluate(async () => {
      const read = async (path: string): Promise<Record<string, unknown>> =>
        (await (await fetch(path)).json()) as Record<string, unknown>;
      return {
        account: await read('/api/accounts/3'),
        winnability: await read('/api/winnability/3'),
      };
    });

    expect(fetched.account['id']).toBe(3);
    expect(String(fetched.account['name']).length).toBeGreaterThan(String(account['name']).length);
    expect(fetched.winnability['increasing']).toHaveLength(
      (winnability['increasing'] as unknown[]).length * 3,
    );
  });

  test('AC-TEST-08 stretchApi passes a write through unchanged', async ({ page }) => {
    // The test edits an account it created, and deletes it at the end (AD-25). Renaming it to the
    // name it has changes nothing, and the reply carries the whole account, so a stretched reply
    // would show a longer name.
    const account = await createAccount(page);
    try {
      const path = `/api/accounts/${String(account.id)}`;
      const write = { name: account.name };
      const plain = await page.request.patch(path, { data: write });
      const plainBody = (await plain.json()) as unknown;
      await stretchApi(page);
      await openOrigin(page);

      const sent = await page.evaluate(
        async ([url, data]) => {
          const res = await fetch(url, {
            method: 'PATCH',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(data),
          });
          return { status: res.status, body: (await res.json()) as unknown };
        },
        [path, write] as const,
      );

      expect(plain.status()).toBe(200);
      expect(sent).toEqual({ status: 200, body: plainBody });
    } finally {
      await page.request.delete(`/api/accounts/${String(account.id)}`);
    }
  });
});
