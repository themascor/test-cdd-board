// Offline, the controls that change data are disabled and nothing is written (AC-PWA-09, AC-PWA-11),
// checked in the production build with its service worker. Each test makes the account it works on
// and removes it at the end, so the seeded data other tests read never changes (AD-25).

import {
  expect,
  test,
  type APIRequestContext,
  type BrowserContext,
  type Locator,
  type Page,
} from '@playwright/test';

import type { Account, AccountInput, Message, Policy, Recommendation } from '@api/index';

import { goOffline, goOnline, visitAndReveal, waitForAppFrameCached } from './support';

const ROLE_KEY = 'cdd-board.role';
const TOOLTIP_TEXT = "You're offline. Reconnect to make changes.";
const NAME = 'Offline Writes Holdings';
const POLICY_NO = 'OFFLINE-0001';
const SUBJECT = 'Offline writes message';
const REPLY_TEXT = 'Thanks, I will call you back.';
const RECOMMENDATION_TITLE = 'Offline writes recommendation';

/** The day after tomorrow as YYYY-MM-DD: the renewal date of a new account may not be in the past. */
function renewalDate(): string {
  const date = new Date();
  date.setDate(date.getDate() + 2);
  return [
    String(date.getFullYear()),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

/** An account number no seeded account and no other e2e test has. */
function accountNumber(): string {
  return String(93000 + Math.floor(Math.random() * 6000));
}

async function createAccount(request: APIRequestContext): Promise<Account> {
  const input: AccountInput = {
    name: NAME,
    segment: 'Mid-Market',
    status: 'Active',
    line: 'Property',
    broker: 'Aon Risk',
    renewalDate: renewalDate(),
    premium: 500000,
    ratedPremium: null,
    lossRatio: null,
    appetite: 'Medium',
    triage: 100,
    winnability: 'Medium',
    address: { line1: '1 Test Street', line2: 'Testville, TS 00001' },
    accountNumber: accountNumber(),
    underwriter: 'Kate Johnson',
    stage: 'Submitted',
  };
  const res = await request.post('/api/accounts', { data: input });
  expect(res.status(), 'POST /api/accounts').toBe(201);
  return (await res.json()) as Account;
}

/** The policy, message and recommendation the account page shows for the account. */
async function addAccountData(request: APIRequestContext, accountId: number): Promise<void> {
  const policy: Omit<Policy, 'id' | 'version'> = {
    accountId,
    policyNo: POLICY_NO,
    lob: 'Property',
    status: 'Active',
    effective: '2026-01-01',
    expiration: '2027-01-01',
    premium: 1000,
    expiringPremium: 900,
    expiringTech: 900,
    renewalToTech: 950,
    renewalTech: 950,
    lossRatio: null,
  };
  const message: Omit<Message, 'id'> = {
    accountId,
    subject: SUBJECT,
    sender: 'Pat Example',
    sentAt: '2025-04-05T15:30:00Z',
    body: 'Please send the renewal terms.',
    status: 'new',
    attachments: [],
    version: 1,
  };
  const recommendation: Omit<Recommendation, 'id'> = {
    accountId,
    title: RECOMMENDATION_TITLE,
    detail: 'Made for the offline test.',
    status: 'open',
    version: 1,
  };
  for (const [path, data] of [
    ['/api/policies', policy],
    ['/api/messages', message],
    ['/api/recommendations', recommendation],
  ] as const) {
    const res = await request.post(path, { data });
    expect(res.status(), `POST ${path}`).toBe(201);
  }
}

/** Sets the role before the app starts, as the avatar menu would have left it. */
async function asUnderwriter(page: Page): Promise<void> {
  await page.addInitScript(
    ([key, value]) => {
      localStorage.setItem(key, value);
    },
    [ROLE_KEY, 'underwriter'] as const,
  );
}

/**
 * Collects every request that changes data, from the page and from the service worker. A request
 * that fails because the network is off is collected too: it was still sent.
 */
function recordWrites(context: BrowserContext): string[] {
  const writes: string[] = [];
  context.on('request', (request) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method())) {
      const sender = request.serviceWorker() ? 'worker' : 'page';
      writes.push(`${sender} ${request.method()} ${new URL(request.url()).pathname}`);
    }
  });
  return writes;
}

/**
 * The writes to wait for and then compare: each goes out from the page, and the service worker
 * passes it on to the network, so the list holds every write twice, once for each sender. Nothing
 * extra in either half means nothing was replayed.
 */
async function expectWritesSentOnce(writes: string[], expected: string[]): Promise<void> {
  await expect.poll(() => writes.length).toBe(expected.length * 2);
  const normalize = (sender: string): string[] =>
    writes
      .filter((write) => write.startsWith(`${sender} `))
      .map((write) => write.slice(sender.length + 1).replace(/\/\d+/g, '/:id'))
      .sort();
  expect(normalize('page')).toEqual(expected);
  expect(normalize('worker')).toEqual(expected);
}

/** The control is disabled for assistive technology, can be focused, and explains itself. */
async function expectOfflineDisabled(page: Page, control: Locator): Promise<void> {
  await expect(control).toHaveAttribute('aria-disabled', 'true');
  // Playwright counts aria-disabled as disabled, so the native property is read directly. Its clicks
  // on such a control are forced: it would wait for the control to be enabled otherwise.
  await expect(control).toHaveJSProperty('disabled', false);
  await control.focus();
  await expect(control).toBeFocused();
  await expect(control).toHaveAttribute('aria-describedby', /app-offline-tooltip-\d+/);
  const tooltipId = (await control.getAttribute('aria-describedby')) ?? '';
  const tooltip = page.locator(`[id="${tooltipId}"]`);
  await expect(tooltip).toHaveAttribute('role', 'tooltip');
  await expect(tooltip).toHaveText(TOOLTIP_TEXT);
}

/** The control no longer holds back, and has no tooltip. */
async function expectOnlineEnabled(control: Locator): Promise<void> {
  await expect(control).not.toHaveAttribute('aria-disabled', 'true');
  await expect(control).not.toHaveAttribute('aria-describedby', /app-offline-tooltip/);
}

test.describe('writes while offline in the production build', () => {
  let account: Account;

  test.beforeEach(async ({ page, request }) => {
    account = await createAccount(request);
    await asUnderwriter(page);
    await page.goto('/');
    await waitForAppFrameCached(page);
  });

  test.afterEach(async ({ context, request }) => {
    await goOnline(context);
    // The test may have deleted the account already.
    const res = await request.delete(`/api/accounts/${String(account.id)}`);
    expect([200, 404], 'DELETE /api/accounts/:id').toContain(res.status());
  });

  test('AC-PWA-11 AC-PWA-09 offline, on the dashboard "+ New", "Edit" and "Delete" are disabled and an open delete dialog sends nothing; back online they work and nothing is replayed', async ({
    page,
    context,
  }) => {
    await page.goto(`/dashboard?q=${encodeURIComponent(NAME)}`);
    const table = page.getByRole('table', { name: 'My accounts list' });
    await expect(table.getByRole('link', { name: NAME })).toBeVisible();
    const actions = page.getByRole('button', { name: `Actions for ${NAME}` });
    const dialog = page.getByRole('alertdialog', { name: `Delete ${NAME}?` });
    const writes = recordWrites(context);

    // The account form is open when the connection drops: it stays open with Save disabled.
    await actions.click();
    await page.getByRole('menuitem', { name: 'Edit' }).click();
    const accountDialog = page.getByRole('dialog', { name: 'Edit account' });
    await expect(accountDialog).toBeVisible();
    await expect(accountDialog.getByLabel('Account name')).toHaveValue(NAME);
    await goOffline(context);
    const saveAccount = accountDialog.getByRole('button', { name: 'Save' });
    await expectOfflineDisabled(page, saveAccount);
    await saveAccount.click({ force: true });
    await expect(accountDialog).toBeVisible();
    await accountDialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(accountDialog).toHaveCount(0);
    expect(writes).toEqual([]);
    await goOnline(context);

    await actions.click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await expect(dialog).toBeVisible();

    await goOffline(context);

    // The dialog stays open with Delete disabled.
    const confirm = dialog.getByRole('button', { name: 'Delete' });
    await expectOfflineDisabled(page, confirm);
    await confirm.click({ force: true });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);

    const newButton = page.getByRole('button', { name: '+ New' });
    await expectOfflineDisabled(page, newButton);
    await newButton.click({ force: true });
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).toHaveURL(/\/dashboard\?/);

    await actions.click();
    await expectOfflineDisabled(page, page.getByRole('menuitem', { name: 'Edit' }));
    await expectOfflineDisabled(page, page.getByRole('menuitem', { name: 'Delete' }));
    await expect(page.getByRole('menuitem', { name: 'Open account' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await page.getByRole('menuitem', { name: 'Edit' }).click({ force: true });
    await page.getByRole('menuitem', { name: 'Delete' }).click({ force: true });
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await page.keyboard.press('Escape');
    expect(writes).toEqual([]);

    await goOnline(context);

    await expectOnlineEnabled(newButton);
    await newButton.click();
    await expect(page.getByRole('dialog', { name: 'New account' })).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    await actions.click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await dialog.getByRole('button', { name: 'Delete' }).click();
    await expect(table.getByRole('link', { name: NAME })).toHaveCount(0);
    await expectWritesSentOnce(writes, ['DELETE /api/accounts/:id']);
  });

  test('AC-PWA-11 AC-PWA-09 offline, on the account page Apply, Reply, Send, "+ New", "Edit" and Save are disabled and nothing is sent; back online they work and nothing is replayed', async ({
    page,
    context,
    request,
  }) => {
    await addAccountData(request, account.id);
    await visitAndReveal(page, `/accounts/${String(account.id)}`);
    const policies = page.getByRole('table', { name: 'Policies' });
    await expect(policies).toContainText(POLICY_NO);
    const card = page.locator('article').filter({ hasText: SUBJECT });
    await card.getByRole('button', { name: `Reply: ${SUBJECT}` }).click();
    const field = card.getByRole('textbox', { name: 'Your reply' });
    await field.fill(REPLY_TEXT);
    const policyActions = page.getByRole('button', { name: `Actions for policy ${POLICY_NO}` });
    await policyActions.click();
    await page.getByRole('menuitem', { name: 'Edit' }).click();
    const policyDialog = page.getByRole('dialog', { name: 'Edit policy' });
    await expect(policyDialog).toBeVisible();
    const writes = recordWrites(context);

    await goOffline(context);

    // The policy dialog stays open with Save disabled.
    const save = policyDialog.getByRole('button', { name: 'Save' });
    await expectOfflineDisabled(page, save);
    await save.click({ force: true });
    await expect(policyDialog).toBeVisible();
    await policyDialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(policyDialog).toHaveCount(0);

    // The reply form stays open with its text and Send disabled.
    const send = card.getByRole('button', { name: 'Send' });
    await expectOfflineDisabled(page, send);
    await send.click({ force: true });
    await expect(field).toHaveValue(REPLY_TEXT);
    await expectOfflineDisabled(page, card.getByRole('button', { name: `Reply: ${SUBJECT}` }));

    const apply = page.getByRole('button', { name: `Apply: ${RECOMMENDATION_TITLE}` });
    await expectOfflineDisabled(page, apply);
    await apply.click({ force: true });
    await expect(apply).toHaveText('Apply');

    const newPolicy = page.getByRole('button', { name: '+ New' });
    await expectOfflineDisabled(page, newPolicy);
    await newPolicy.click({ force: true });
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await policyActions.click();
    await expectOfflineDisabled(page, page.getByRole('menuitem', { name: 'Edit' }));
    await page.getByRole('menuitem', { name: 'Edit' }).click({ force: true });
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.keyboard.press('Escape');
    expect(writes).toEqual([]);

    await goOnline(context);

    await expectOnlineEnabled(send);
    await expectOnlineEnabled(apply);
    await expectOnlineEnabled(newPolicy);
    await send.click();
    await expect(page.getByText('Reply sent.')).toBeVisible();
    await apply.click();
    await expect(page.getByRole('button', { name: 'Applied' })).toBeVisible();
    await expectWritesSentOnce(writes, [
      'PATCH /api/messages/:id',
      'PATCH /api/recommendations/:id',
      'POST /api/messages/:id/replies',
    ]);
  });
});
