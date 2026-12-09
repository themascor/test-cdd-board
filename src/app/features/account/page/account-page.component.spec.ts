import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { DeferBlockBehavior, DeferBlockState, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { render, screen, within } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { of } from 'rxjs';

import { BASE_PATH_DEFAULT } from '@api/index';
import { MARINE_CARGO_POLICY, MARITIME_LOGISTICS } from '@features/account/data/account.fixture';
import { PoliciesTableStore } from '@features/account/policies-table/state/policies-table.store';
import { AccountStore } from '@features/account/state/account.store';
import { ROUTE_ACCOUNT } from '@features/account/state/account.tokens';
import { provideTestTranslations } from '@testing/index';

import { AccountPage } from './account-page.component';

/** The slot placeholders the page holds, in document order (AD-05). */
function slotNames(root: ParentNode): (string | null)[] {
  return [...root.querySelectorAll('[data-slot]')].map((slot) => slot.getAttribute('data-slot'));
}

/** The height each element marked with `attribute` is given, by the section it names. */
function heightsBy(
  root: ParentNode,
  attribute: 'data-placeholder' | 'data-slot',
): Record<string, string> {
  const heights: Record<string, string> = {};
  for (const element of root.querySelectorAll<HTMLElement>(`[${attribute}]`)) {
    // A slot whose cards wrap below 1280 px (AC-UI-05) grows past its crop's height: it has a minimum.
    heights[element.getAttribute(attribute) ?? ''] =
      element.style.height || element.style.minHeight;
  }
  return heights;
}

/** The placeholders of the page's `@defer` blocks, by the section they stand in for. */
function placeholders(root: ParentNode): Record<string, string> {
  return heightsBy(root, 'data-placeholder');
}

async function renderPage(options: { deferred?: DeferBlockState } = {}) {
  const view = await render(AccountPage, {
    providers: [
      provideTestTranslations(),
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: BASE_PATH_DEFAULT, useValue: '/api' },
      // The Account routes provide the store the page's sections read (AD-20).
      AccountStore,
      PoliciesTableStore,
      { provide: ROUTE_ACCOUNT, useValue: of(MARITIME_LOGISTICS) },
    ],
    deferBlockBehavior: DeferBlockBehavior.Manual,
    ...(options.deferred === undefined ? {} : { deferBlockStates: options.deferred }),
  });
  return { ...view, http: TestBed.inject(HttpTestingController) };
}

describe('AccountPage', () => {
  it('AC-ACCT-03 shows the header of the resolved account, whose name is the page h1', async () => {
    await renderPage();

    expect(screen.getByRole('heading', { level: 1, name: 'Maritime Logistics Corp' })).toBeTruthy();
  });

  it('AC-ACCT-02 shows the breadcrumb above the account name', async () => {
    await renderPage();

    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeTruthy();
  });

  it("AC-ACCT-01 provides the account store: the account's policies are requested unfiltered", async () => {
    const { http } = await renderPage();

    TestBed.tick();

    http.expectOne('/api/policies?accountId=3').flush([MARINE_CARGO_POLICY]);
  });

  it('AC-PERF-01 leaves the Account Details, Communication and Policies table in @defer blocks, each showing a placeholder first', async () => {
    const { container } = await renderPage();

    expect(Object.keys(placeholders(container))).toEqual([
      'account-details',
      'communication',
      'policies-table',
    ]);
    expect(slotNames(container)).not.toContain('account-details');
    expect(slotNames(container)).not.toContain('communication');
    expect(slotNames(container)).not.toContain('policies-table');
  });

  it('AC-PERF-01 each placeholder is the height of its region crop (D-ACCT.details-nav, D-ACCT.communication, D-ACCT.policies-table)', async () => {
    const { container } = await renderPage();

    expect(placeholders(container)).toEqual({
      'account-details': '1138px',
      communication: '818px',
      'policies-table': '553px',
    });
  });

  it('AC-PERF-01 AD-05 a deferred block that renders shows its slot at the same height, in place of its placeholder', async () => {
    const { container } = await renderPage({ deferred: DeferBlockState.Complete });

    expect(placeholders(container)).toEqual({});
    expect(heightsBy(container, 'data-slot')).toMatchObject({
      'account-details': '1138px',
      communication: '818px',
      'policies-table': '553px',
    });
  });

  it.each([
    ['AC-ACCT-04', 'needs-attention', 'Needs Attention'],
    ['AC-ACCT-09', 'account-status', 'Account Status'],
    ['AC-ACCT-10', 'compliance', 'Compliance & Documentation'],
  ])('%s fills the %s slot with its section, headed "%s"', async (_ac, slot, heading) => {
    const { container, http } = await renderPage();
    TestBed.tick();
    http.expectOne('/api/attentionItems?accountId=3').flush([]);

    const slotElement = container.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
    expect(slotElement).not.toBeNull();
    expect(
      await within(slotElement ?? container).findByRole('heading', { level: 2, name: heading }),
    ).toBeTruthy();
  });

  it('AC-ACCT-05 AC-ACCT-06 AC-ACCT-07 fills the performance-metrics slot with Performance Metrics, whose Exposure Distribution reads the policies the page loaded', async () => {
    const { container, http } = await renderPage();
    TestBed.tick();
    http.expectOne('/api/policies?accountId=3').flush([MARINE_CARGO_POLICY]);

    const slot = container.querySelector<HTMLElement>('[data-slot="performance-metrics"]');
    expect(slot).not.toBeNull();
    const within_ = within(slot ?? container);
    expect(
      await within_.findByRole('heading', { level: 2, name: 'Performance Metrics' }),
    ).toBeTruthy();
    expect(await within_.findByRole('table', { name: 'Exposure Distribution' })).toBeTruthy();
  });

  it("AC-ACCT-08 fills the policy-cards slot with the account's policies as cards, and retries the policies from its Retry button", async () => {
    const { container, http } = await renderPage();
    TestBed.tick();
    http
      .expectOne('/api/policies?accountId=3')
      .flush('boom', { status: 500, statusText: 'Server Error' });

    const slot = container.querySelector<HTMLElement>('[data-slot="policy-cards"]');
    await userEvent.click(await within(slot ?? container).findByRole('button', { name: 'Retry' }));
    http.expectOne('/api/policies?accountId=3').flush([MARINE_CARGO_POLICY]);

    expect(
      await within(slot ?? container).findByRole('heading', { level: 3, name: 'Marine Cargo' }),
    ).toBeTruthy();
  });

  it("AC-ACCT-15 fills the communication slot with the account's messages once the deferred block renders", async () => {
    const { container, http } = await renderPage({ deferred: DeferBlockState.Complete });
    TestBed.tick();
    http.expectOne('/api/messages?accountId=3&_sort=sentAt&_order=desc').flush([
      {
        id: 1,
        accountId: 3,
        subject: 'Policy Renewal - Auto Insurance 5/15/25',
        sender: 'Michael Roberts',
        sentAt: '2025-04-05T15:30:00Z',
        body: 'Hello Arthur',
        status: 'new',
        attachments: [],
        version: 1,
      },
    ]);

    const slot = container.querySelector<HTMLElement>('[data-slot="communication"]');
    expect(slot).not.toBeNull();
    const within_ = within(slot ?? container);
    expect(await within_.findByRole('heading', { level: 2, name: 'Communication' })).toBeTruthy();
    expect(
      await within_.findByRole('heading', {
        level: 3,
        name: 'Policy Renewal - Auto Insurance 5/15/25',
      }),
    ).toBeTruthy();
  });

  it('AD-05 leaves one slot per section, in the order of the page, each the height of its region crop', async () => {
    const { container } = await renderPage({ deferred: DeferBlockState.Complete });

    expect(slotNames(container)).toEqual([
      'needs-attention',
      'performance-metrics',
      'policy-cards',
      'account-status',
      'compliance',
      'account-details',
      'communication',
      'policies-table',
    ]);
    const heights = [...container.querySelectorAll<HTMLElement>('[data-slot]')].map(
      (slot) => slot.style.height || slot.style.minHeight,
    );
    expect(heights).toEqual([
      '164px',
      '312px',
      '240px',
      '225px',
      '225px',
      '1138px',
      '818px',
      '553px',
    ]);
  });

  it('AD-05 AC-ACCT-11 fills the account-details slot with Account Details once its @defer block renders', async () => {
    const { container } = await renderPage({ deferred: DeferBlockState.Complete });

    expect(
      container.querySelector('[data-slot="account-details"] app-account-details'),
    ).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Account Details' })).toBeTruthy();
  });

  it('AD-05 AC-ACCT-19 fills the policies-table slot with the Policies table once its @defer block renders', async () => {
    const { container } = await renderPage({ deferred: DeferBlockState.Complete });

    const slot = container.querySelector<HTMLElement>('[data-slot="policies-table"]');
    expect(slot?.querySelector('app-policies-table')).toBeTruthy();
    expect(within(slot ?? container).getByRole('region', { name: 'Policies' })).toBeTruthy();
  });

  it('AD-05 AC-PERF-01 leaves Account Details out until its block renders', async () => {
    await renderPage();

    expect(screen.queryByRole('heading', { name: 'Account Details' })).toBeNull();
  });
});
