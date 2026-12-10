import { expect, test } from '@playwright/test';

import { checkCards, checkSections } from './support/page-checks';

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
});
