// A new account's Account page (AC-MANAGE-15). The account is created through the Mock API and
// removed at the end, so the seeded data other tests read never changes (AD-25).

import { expect, test, type APIRequestContext } from '@playwright/test';

import type { Account, AccountInput } from '@api/index';

const ACCOUNT_NAME = 'Brand New Holdings';

/** The panels a new account has no data for, each with the empty-state text it shows. */
const EMPTY_PANELS = [
  'Nothing needs attention right now.',
  'No policy premium to show.',
  'This account has no policies.',
  'No factors to show.',
  'No scores to show.',
  'No recommendations right now.',
  'No messages to show.',
  'No policies match.',
];

/** The sections of the Account page that load when they near the viewport. */
const DEFERRED_SECTIONS = ['account-details', 'communication', 'policies-table'];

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

/** An account number no seeded account and no other e2e test (which use 90001 to 90003) has. */
function accountNumber(): string {
  return String(91000 + Math.floor(Math.random() * 9000));
}

async function createAccount(request: APIRequestContext): Promise<Account> {
  const input: AccountInput = {
    name: ACCOUNT_NAME,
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

test("AC-MANAGE-15 a new account's page loads without errors and each panel without data shows its empty state", async ({
  page,
  request,
}) => {
  const account = await createAccount(request);
  try {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto(`/accounts/${String(account.id)}`);
    await expect(page.getByRole('heading', { level: 1, name: ACCOUNT_NAME })).toBeVisible();

    // The tall sections load when they near the viewport (AC-PERF-01): scroll to each in turn.
    for (const section of DEFERRED_SECTIONS) {
      const slot = page.locator(`[data-slot="${section}"]`);
      await expect(async () => {
        await page
          .locator(`[data-placeholder="${section}"], [data-slot="${section}"]`)
          .scrollIntoViewIfNeeded({ timeout: 1000 });
        await expect(slot).toBeVisible({ timeout: 1000 });
      }).toPass();
    }
    for (const text of EMPTY_PANELS) {
      const panel = page.getByText(text, { exact: true }).first();
      await panel.scrollIntoViewIfNeeded();
      await expect(panel, text).toBeVisible();
    }

    // No rated premium and no loss ratio: the Loss Ratio card shows "N/A" (AC-MANAGE-16).
    const lossRatioCard = page.locator('[data-metric-card]', {
      has: page.getByRole('heading', { level: 3, name: 'Loss Ratio' }),
    });
    await expect(lossRatioCard).toContainText('N/A');

    expect(errors).toEqual([]);
  } finally {
    const res = await request.delete(`/api/accounts/${String(account.id)}`);
    expect(res.status(), 'DELETE /api/accounts/:id').toBe(200);
  }
});
