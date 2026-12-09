import { expect, test, type Locator, type Page } from '@playwright/test';

import { BOX_TOLERANCE_PX, expectBox, expectColor, expectRadius } from './support/tokens';

// Maritime Logistics Corp is account 3 of the Mock API's seed: the account of the design.
const ACCOUNT_PATH = '/accounts/3';
const MESSAGES_PATH = '/api/messages?';

const SUBJECTS = [
  'Policy Renewal - Auto Insurance 5/15/25',
  'New Quote Request - Workers Comp Insurance',
  'Fwd: New Submission - BPM Real Estate - EFF 4/1/24',
  'New Business: BPM Real Estate Group, LLC',
];

/** The Communication section; the Policies table has a Filter and a Group button too. */
function section(page: Page): Locator {
  return page.locator('[data-slot="communication"]');
}

/** The section's cards, once the deferred block has rendered. */
function cards(page: Page): Locator {
  return page.locator('[data-slot="communication"] article');
}

/** The card with a subject. */
function card(page: Page, subject: string): Locator {
  return cards(page).filter({ has: page.getByRole('heading', { level: 3, name: subject }) });
}

function subjects(page: Page): Locator {
  return cards(page).getByRole('heading', { level: 3 });
}

test.describe('Communication', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(ACCOUNT_PATH);
    // The section is in a @defer (on viewport) block: it renders when the page scrolls to it.
    await page
      .locator('[data-placeholder="communication"], [data-slot="communication"]')
      .scrollIntoViewIfNeeded();
    await expect(cards(page)).toHaveCount(4);
  });

  test('AC-ACCT-15 lists the account messages newest first with their tags, dates and a Reply button each', async ({
    page,
  }) => {
    await expect(subjects(page)).toHaveText(SUBJECTS);
    await expect(card(page, SUBJECTS[0] ?? '')).toContainText('NEW');
    await expect(card(page, SUBJECTS[0] ?? '')).toContainText('Michael Roberts // 4/5/2025');
    await expect(card(page, SUBJECTS[2] ?? '')).toContainText('Responded');
    await expect(card(page, SUBJECTS[3] ?? '').locator('[data-message-tag]')).toHaveCount(0);
    await expect(cards(page).getByRole('button', { name: /^Reply:/ })).toHaveCount(4);
    await expect(card(page, SUBJECTS[0] ?? '')).toContainText('3 attachments');
  });

  test('AC-ACCT-15 a new message has a 2 px primary-strong border that turns primary on hover, and four body lines; the others one', async ({
    page,
  }) => {
    const fresh = card(page, SUBJECTS[0] ?? '');
    await expect(fresh).toHaveCSS('border-top-width', '2px');
    await expectColor(fresh, 'border-top-color', '#1E40AF');
    await expectRadius(fresh, 29);

    await fresh.hover();
    await expectColor(fresh, 'border-top-color', '#3B82F6');

    await expect(fresh.locator('p').nth(1)).toHaveCSS('-webkit-line-clamp', '4');
    const responded = card(page, SUBJECTS[2] ?? '');
    await expect(responded.locator('p').nth(1)).toHaveCSS('-webkit-line-clamp', '1');
  });

  test('AC-ACCT-15 D-ACCT.communication: the card and the first message card sit where the design draws them', async ({
    page,
  }) => {
    const panel = page.locator('[data-slot="communication"] > app-communication > section > div');
    const box = await panel.boundingBox();
    // The design's second new card shows two body lines where a new card allows four, so the
    // panel may be taller than the design's 727 px, never shorter.
    expect(Math.abs((box?.x ?? 0) - 142)).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
    expect(Math.abs((box?.width ?? 0) - 1646)).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(727 - BOX_TOLERANCE_PX);
    await expectColor(panel, 'background-color', '#1E2233');
    await expectRadius(panel, 24);
    await expectBox(card(page, SUBJECTS[0] ?? ''), { x: 178, y: 2616, w: 779, h: 304 });
  });

  test('AC-ACCT-16 typing in the search field sends q once and shows the messages the Mock API matched', async ({
    page,
  }) => {
    const requests: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes(MESSAGES_PATH)) requests.push(request.url());
    });

    await page
      .getByRole('searchbox', { name: 'Search messages' })
      .pressSequentially('workers', { delay: 30 });

    await expect(subjects(page)).toHaveText([SUBJECTS[1] ?? '']);
    expect(requests).toHaveLength(1);
    expect(new URL(requests[0] ?? '').searchParams.get('q')).toBe('workers');
  });

  test('AC-ACCT-16 the Filter panel filters by status through the Mock API', async ({ page }) => {
    await section(page).getByRole('button', { name: 'Filter' }).click();
    const panel = page.getByRole('dialog', { name: 'Filters' });
    await panel.getByRole('combobox', { name: 'Status' }).click();
    await expect(page.getByRole('option')).toHaveText(['All', 'New', 'Responded']);

    const [request] = await Promise.all([
      page.waitForRequest((r) => r.url().includes(MESSAGES_PATH) && r.url().includes('status=')),
      page.getByRole('option', { name: 'Responded' }).click(),
    ]);

    expect(new URL(request.url()).searchParams.get('status')).toBe('responded');
    await expect(subjects(page)).toHaveText([SUBJECTS[2] ?? '']);
  });

  test('AC-ACCT-16 the Group menu groups the messages by status without asking the Mock API again', async ({
    page,
  }) => {
    let requests = 0;
    page.on('request', (request) => {
      if (request.url().includes(MESSAGES_PATH)) requests++;
    });

    await section(page).getByRole('button', { name: 'Group', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Status' }).click();

    for (const [group, subject] of [
      ['New', SUBJECTS[0]],
      ['Responded', SUBJECTS[2]],
      ['Read', SUBJECTS[3]],
    ] as const) {
      await expect(
        section(page)
          .getByRole('group', { name: group })
          .getByRole('heading', { level: 3 })
          .first(),
      ).toHaveText(subject ?? '');
    }
    expect(requests).toBe(0);
  });

  test('AC-ACCT-17 the attachments chip shows and hides the file names, with aria-expanded', async ({
    page,
  }) => {
    const message = card(page, SUBJECTS[0] ?? '');
    const chip = message.getByRole('button', { name: '3 attachments' });

    await expect(chip).toHaveAttribute('aria-expanded', 'false');
    await chip.click();
    await expect(chip).toHaveAttribute('aria-expanded', 'true');
    await expect(message.getByRole('listitem')).toHaveText([
      'Current_Auto_Policy.pdf',
      'Premium_Breakdown.xlsx',
      'Coverage_Options.pdf',
    ]);

    await chip.click();
    await expect(chip).toHaveAttribute('aria-expanded', 'false');
    await expect(message.getByRole('listitem')).toHaveCount(0);
  });
});

test.describe('Communication replies', () => {
  const MESSAGE_ID = 1;
  const SUBJECT = SUBJECTS[0] ?? '';
  const REPLY_TEXT = 'Thanks, Michael. I will call you on Monday.';

  test.beforeEach(async ({ page }) => {
    await page.goto(ACCOUNT_PATH);
    await page
      .locator('[data-placeholder="communication"], [data-slot="communication"]')
      .scrollIntoViewIfNeeded();
    await expect(cards(page)).toHaveCount(4);
  });

  async function openReply(page: Page): Promise<Locator> {
    const message = card(page, SUBJECT);
    await message.getByRole('button', { name: `Reply: ${SUBJECT}` }).click();
    return message.getByRole('textbox', { name: 'Your reply' });
  }

  test('AC-ACCT-18 Reply opens a form under the message; Send needs text of at most 2000 characters', async ({
    page,
  }) => {
    const field = await openReply(page);
    const message = card(page, SUBJECT);
    const send = message.getByRole('button', { name: 'Send' });

    await expect(field).toBeFocused();
    await expect(send).toBeDisabled();

    await field.focus();
    await field.blur();
    await expect(message.getByText('Enter a message.')).toBeVisible();

    await field.fill('a'.repeat(2000));
    await expect(send).toBeEnabled();
    await field.fill('a'.repeat(2001));
    await expect(message.getByText('Use at most 2000 characters.')).toBeVisible();
    await expect(send).toBeDisabled();

    await message.getByRole('button', { name: 'Cancel' }).click();
    await expect(field).toHaveCount(0);
    await expect(message.getByRole('button', { name: `Reply: ${SUBJECT}` })).toBeFocused();
  });

  test('AC-ACCT-18 Send posts the reply and patches the message to responded, then shows both', async ({
    page,
    request,
  }) => {
    const field = await openReply(page);
    const message = card(page, SUBJECT);
    await field.fill(REPLY_TEXT);

    const posted = page.waitForRequest(
      (r) =>
        r.method() === 'POST' && r.url().endsWith(`/api/messages/${String(MESSAGE_ID)}/replies`),
    );
    const patched = page.waitForRequest(
      (r) => r.method() === 'PATCH' && r.url().endsWith(`/api/messages/${String(MESSAGE_ID)}`),
    );
    await message.getByRole('button', { name: 'Send' }).click();

    try {
      expect((await posted).postDataJSON()).toMatchObject({ author: 'Arthur', body: REPLY_TEXT });
      const patch = await patched;
      expect(patch.postDataJSON()).toEqual({ status: 'responded' });
      expect(patch.headers()['if-match']).toBe('1');

      await expect(field).toHaveCount(0);
      await expect(message.getByRole('list', { name: 'Replies' })).toContainText(REPLY_TEXT);
      await expect(message.getByRole('list', { name: 'Replies' })).toContainText('Arthur //');
      await expect(message.locator('[data-message-tag]')).toHaveText('Responded');
      await expect(page.getByText('Reply sent.')).toBeVisible();
    } finally {
      // The Mock API is shared by every test: put its data back.
      const replies = (await (
        await request.get(`/api/messages/${String(MESSAGE_ID)}/replies`)
      ).json()) as { id: number; body: string }[];
      for (const reply of replies.filter((r) => r.body === REPLY_TEXT)) {
        await request.delete(`/api/replies/${String(reply.id)}`);
      }
      await request.patch(`/api/messages/${String(MESSAGE_ID)}`, { data: { status: 'new' } });
    }
  });

  test('AC-ACCT-18 shows the reply and Responded at once, and puts both back with one error toast when Send fails', async ({
    page,
  }) => {
    let release = (): void => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(`**/api/messages/${String(MESSAGE_ID)}/replies`, async (route) => {
      await gate;
      await route.fulfill({ status: 400, json: { error: 'rejected' } });
    });
    const field = await openReply(page);
    const message = card(page, SUBJECT);
    await field.fill(REPLY_TEXT);

    await message.getByRole('button', { name: 'Send' }).click();

    // Nothing has been answered yet.
    await expect(message.getByRole('list', { name: 'Replies' })).toContainText(REPLY_TEXT);
    await expect(message.locator('[data-message-tag]')).toHaveText('Responded');
    await expect(message.getByRole('button', { name: 'Send' })).toBeDisabled();

    release();

    await expect(message.getByRole('list', { name: 'Replies' })).toHaveCount(0);
    await expect(message.locator('[data-message-tag]')).toHaveText('NEW');
    await expect(page.getByRole('alert')).toHaveCount(1);
    await expect(page.getByRole('alert')).toContainText("We couldn't send your reply");
    await expect(field).toHaveValue(REPLY_TEXT);
    await expect(message.getByRole('button', { name: 'Send' })).toBeEnabled();
  });

  test('AC-ACCT-18 AC-UI-06 the reply form and the replies fade in with transform and opacity only', async ({
    page,
  }) => {
    const message = card(page, SUBJECT);
    const animated = await message.getByRole('button', { name: `Reply: ${SUBJECT}` }).evaluate(
      (button) =>
        new Promise<{ name: string; properties: string[] }[]>((resolve) => {
          const article = button.closest('article');
          (button as HTMLButtonElement).click();
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              const form = article?.querySelector('[id$="-reply"]');
              resolve(
                (form?.getAnimations() ?? []).map((animation) => {
                  const frames = (animation.effect as KeyframeEffect).getKeyframes();
                  const own = (key: string): boolean =>
                    !['offset', 'easing', 'composite', 'computedOffset'].includes(key);
                  const properties = new Set<string>();
                  for (const frame of frames) {
                    for (const key of Object.keys(frame).filter(own)) properties.add(key);
                  }
                  return {
                    name: (animation as CSSAnimation).animationName,
                    properties: [...properties].sort(),
                  };
                }),
              );
            });
          });
        }),
    );

    expect(animated).toHaveLength(1);
    expect(animated[0]?.name).toMatch(/reply-in$/);
    expect(animated[0]?.properties).toEqual(['opacity', 'transform']);
  });

  test('AC-ACCT-18 AC-A11Y-08 with Group: Status the reply moves its message to Responded, is announced, and the focus lands on its Reply button', async ({
    page,
    request,
  }) => {
    await section(page).getByRole('button', { name: 'Group', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Status' }).click();
    const field = await openReply(page);
    await field.fill(REPLY_TEXT);

    await card(page, SUBJECT).getByRole('button', { name: 'Send' }).click();

    try {
      const responded = section(page).getByRole('group', { name: 'Responded' });
      const moved = responded.locator('article').filter({ hasText: SUBJECT });
      await expect(moved.getByRole('list', { name: 'Replies' })).toContainText(REPLY_TEXT);
      await expect(page.getByText('Reply sent.')).toBeVisible();
      await expect(moved.getByRole('button', { name: `Reply: ${SUBJECT}` })).toBeFocused();
      await expect(page.getByRole('textbox', { name: 'Your reply' })).toHaveCount(0);
    } finally {
      const replies = (await (
        await request.get(`/api/messages/${String(MESSAGE_ID)}/replies`)
      ).json()) as { id: number; body: string }[];
      for (const reply of replies.filter((r) => r.body === REPLY_TEXT)) {
        await request.delete(`/api/replies/${String(reply.id)}`);
      }
      await request.patch(`/api/messages/${String(MESSAGE_ID)}`, { data: { status: 'new' } });
    }
  });

  test('AC-ACCT-18 with Group: Status a failed reply keeps the form and its text in the card the message goes back to', async ({
    page,
  }) => {
    await page.route(`**/api/messages/${String(MESSAGE_ID)}/replies`, (route) =>
      route.fulfill({ status: 400, json: { error: 'rejected' } }),
    );
    await section(page).getByRole('button', { name: 'Group', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Status' }).click();
    const field = await openReply(page);
    await field.fill(REPLY_TEXT);

    await card(page, SUBJECT).getByRole('button', { name: 'Send' }).click();

    const fresh = section(page).getByRole('group', { name: 'New' });
    await expect(fresh.getByRole('textbox', { name: 'Your reply' })).toHaveValue(REPLY_TEXT);
    await expect(page.getByRole('alert')).toHaveCount(1);
    await expect(fresh.locator('article').filter({ hasText: SUBJECT })).toContainText('NEW');
  });
});
