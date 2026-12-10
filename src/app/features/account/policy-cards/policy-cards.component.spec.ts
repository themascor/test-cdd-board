import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { render, screen, within } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import type { Policy } from '@api/index';
import { provideTestTranslations } from '@testing/index';

import { skeletonShapeOf } from '../data/skeleton-shape.fixture';
import { MARINE_CARGO_POLICY } from '../data/account.fixture';
import { AccountStore } from '../state/account.store';
import { PolicyCards } from './policy-cards.component';

function policy(id: number, lob: string, premium: number, effective: string | null): Policy {
  return { ...MARINE_CARGO_POLICY, id, lob, premium, effective };
}

/** The seed's five policies of Maritime Logistics Corp, as D-ACCT.policy-cards draws them. */
const SEED_POLICIES: Policy[] = [
  policy(1, 'Marine Cargo', 625000, '2026-06-30'),
  policy(2, 'General Liability', 175000, '2026-06-30'),
  policy(3, 'Workers Comp', 75000, null),
  policy(4, 'Property', 64829.83, null),
  policy(5, 'Umbrella', 275000, '2026-03-13'),
];

interface StoreState {
  policies?: Policy[];
  loading?: boolean;
  failed?: boolean;
  onRetry?: () => void;
}

async function renderCards(inputs: StoreState = {}) {
  const view = await render(PolicyCards, {
    providers: [
      provideTestTranslations(),
      provideHttpClient(),
      provideHttpClientTesting(),
      {
        provide: AccountStore,
        useValue: {
          policies: signal(inputs.policies ?? SEED_POLICIES),
          policiesLoading: signal(inputs.loading ?? false),
          policiesFailed: signal(inputs.failed ?? false),
          reloadPolicies: inputs.onRetry ?? vi.fn(),
        },
      },
    ],
  });
  return { ...view, http: TestBed.inject(HttpTestingController) };
}

/** The cards as the page shows them: the line's name, then the two detail lines. */
function readCards(): string[][] {
  return screen.getAllByRole('listitem').map((card) => {
    const name = within(card).getByRole('heading', { level: 3 }).textContent.trim();
    const details = [...card.querySelectorAll('p')].map((line) => line.textContent.trim());
    return [name, ...details];
  });
}

describe('PolicyCards', () => {
  it('AC-ACCT-08 shows the heading "Policies" over one card per policy', async () => {
    await renderCards();

    expect(screen.getByRole('heading', { level: 2, name: 'Policies' })).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
  });

  it('AC-ACCT-08 DEC-13 shows each card with the line, "Premium: <amount>" in whole dollars and "Eff.Date: <M/D/YYYY>"', async () => {
    await renderCards();

    expect(readCards()).toEqual([
      ['Marine Cargo', 'Premium: $625,000', 'Eff.Date: 6/30/2026'],
      ['General Liability', 'Premium: $175,000', 'Eff.Date: 6/30/2026'],
      ['Workers Comp', 'Premium: $75,000', 'Eff.Date: ---'],
      ['Property', 'Premium: $64,829.83', 'Eff.Date: ---'],
      ['Umbrella', 'Premium: $275,000', 'Eff.Date: 3/13/2026'],
    ]);
  });

  it("AC-ACCT-08 draws each card with its line's icon", async () => {
    const { http } = await renderCards({ policies: SEED_POLICIES });

    for (const icon of [
      'line-marine-cargo',
      'line-general-liability',
      'line-workers-comp',
      'line-property',
      'line-umbrella',
    ]) {
      http.expectOne(`/assets/icons/${icon}.svg`).flush('<svg></svg>');
    }
  });

  it('AC-ACCT-08 shows no cards for an account without policies, and says so', async () => {
    await renderCards({ policies: [] });

    expect(screen.queryByRole('listitem')).toBeNull();
    expect(screen.getByText('This account has no policies.')).toBeTruthy();
  });

  it('AC-ACCT-08 AC-DATA-11 shows a busy skeleton while the policies load', async () => {
    await renderCards({ policies: [], loading: true });

    expect(screen.getByRole('status', { name: 'Loading' }).getAttribute('aria-busy')).toBe('true');
  });

  it('AC-UI-21 AC-TEST-10 the loading Policies cards is a rows skeleton marked policy-cards', async () => {
    const { container } = await renderCards({ policies: [], loading: true });

    expect(skeletonShapeOf(container, 'policy-cards')).toBe('rows');
  });

  it('AC-ACCT-08 AC-DATA-11 shows an error with Retry when the policies fail, and Retry is passed on', async () => {
    const onRetry = vi.fn();
    await renderCards({ policies: [], failed: true, onRetry });

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('AC-ACCT-08 makes the row of cards a focusable, named region, so it scrolls with the keyboard', async () => {
    await renderCards();

    const row = screen.getByRole('region', { name: 'Policies' });

    expect(row.getAttribute('tabindex')).toBe('0');
    expect(within(row).getAllByRole('listitem')).toHaveLength(5);
  });
});
