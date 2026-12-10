import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { render, screen, waitFor } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import type { Account } from '@api/index';
import { ToastService } from '@shared/components/toast/toast.service';
import { provideTestTranslations } from '@testing/index';

import { MARINE_CARGO_POLICY, MARITIME_LOGISTICS } from '../data/account.fixture';
import { AccountStore } from '../state/account.store';
import { PerformanceMetrics } from './performance-metrics.component';

async function renderMetrics(account: Account = MARITIME_LOGISTICS) {
  const store = {
    account: signal(account),
    policies: signal([MARINE_CARGO_POLICY]),
    policiesLoading: signal(false),
    policiesFailed: signal(false),
    reloadPolicies: vi.fn(),
  };
  return render(PerformanceMetrics, {
    providers: [provideTestTranslations(), { provide: AccountStore, useValue: store }],
  });
}

/** The card a heading titles. */
function cardTitled(name: string): HTMLElement {
  const card = screen
    .getByRole('heading', { level: 3, name })
    .closest<HTMLElement>('[data-metric-card]');
  if (!card) {
    throw new Error(`no card titled ${name}`);
  }
  return card;
}

/** The text of a card's paragraphs, in order. */
function paragraphs(card: HTMLElement): string[] {
  return [...card.querySelectorAll('p')].map((line) => line.textContent.trim());
}

/** A stand-in for the Winnability panel Account Details renders (AD-16). */
function addWinnabilityPanel(): HTMLElement {
  const panel = document.createElement('div');
  panel.id = 'winnability';
  panel.tabIndex = -1;
  document.body.append(panel);
  return panel;
}

describe('PerformanceMetrics', () => {
  const scrollIntoView = vi.fn();

  beforeEach(() => {
    // jsdom has no layout: it has no scrollIntoView.
    scrollIntoView.mockReset();
    Element.prototype.scrollIntoView = scrollIntoView;
  });

  afterEach(() => {
    document.getElementById('winnability')?.remove();
    document.querySelector('[data-placeholder]')?.remove();
  });

  it('AC-ACCT-05 shows the heading "Performance Metrics" over cards titled Winnability, Loss Ratio, Premium Growth and Exposure Distribution', async () => {
    await renderMetrics();

    expect(screen.getByRole('heading', { level: 2, name: 'Performance Metrics' })).toBeTruthy();
    expect(
      screen.getAllByRole('heading', { level: 3 }).map((title) => title.textContent.trim()),
    ).toEqual(['Winnability', 'Loss Ratio', 'Premium Growth', 'Exposure Distribution']);
  });

  it("AC-ACCT-05 the Winnability card shows the account's level, with four decorative dots", async () => {
    await renderMetrics();

    const card = cardTitled('Winnability');

    expect(paragraphs(card)).toEqual(['Very Strong']);
    const dots = card.querySelectorAll('[data-dot]');
    expect(dots).toHaveLength(4);
    expect(dots[0]?.closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it("AC-ACCT-05 the Winnability card follows the account's level", async () => {
    await renderMetrics({ ...MARITIME_LOGISTICS, winnability: 'Weak' });

    expect(paragraphs(cardTitled('Winnability'))).toEqual(['Weak']);
  });

  it('AC-ACCT-05 "See all factors" scrolls to the Winnability panel and focuses it', async () => {
    await renderMetrics();
    const panel = addWinnabilityPanel();

    await userEvent.click(screen.getByRole('button', { name: /See all factors/ }));

    expect(scrollIntoView).toHaveBeenCalledOnce();
    expect(scrollIntoView.mock.contexts[0]).toBe(panel);
    expect(document.activeElement).toBe(panel);
  });

  it('AC-ACCT-05 AC-PERF-06 "See all factors" before Account Details has rendered brings its placeholder into view, then focuses the panel once it renders', async () => {
    await renderMetrics();
    const placeholder = document.createElement('div');
    placeholder.dataset['placeholder'] = 'account-details';
    document.body.append(placeholder);

    await userEvent.click(screen.getByRole('button', { name: /See all factors/ }));
    expect(scrollIntoView.mock.contexts[0]).toBe(placeholder);
    expect(document.activeElement).not.toHaveProperty('id', 'winnability');

    const panel = addWinnabilityPanel();

    await waitFor(() => {
      expect(document.activeElement).toBe(panel);
    });
    expect(scrollIntoView.mock.contexts[1]).toBe(panel);
  });

  it('AC-ACCT-06 the Loss Ratio card shows "<lossRatio>%" and "vs <target>% target"', async () => {
    await renderMetrics();

    expect(paragraphs(cardTitled('Loss Ratio'))).toEqual(['25%', 'vs 42% target']);
  });

  it('AC-MANAGE-16 the Loss Ratio card shows "N/A" for a null loss ratio, with the target beside it', async () => {
    await renderMetrics({ ...MARITIME_LOGISTICS, lossRatio: null });

    expect(paragraphs(cardTitled('Loss Ratio'))).toEqual(['N/A', 'vs 42% target']);
  });

  it('AC-ACCT-06 the Premium Growth card shows "<growth>%", "YoY increase" and "<written> vs <target> Target" in compact currency', async () => {
    await renderMetrics();

    expect(paragraphs(cardTitled('Premium Growth'))).toEqual([
      '12.4%',
      'YoY increase',
      '$123M vs $150M Target',
    ]);
  });

  it('AC-ACCT-06 formats the metrics of another account', async () => {
    await renderMetrics({
      ...MARITIME_LOGISTICS,
      lossRatio: 31.5,
      metrics: {
        lossRatioTarget: 40,
        premiumGrowthPct: 8,
        writtenPremium: 2350000,
        premiumTarget: 875000,
      },
    });

    expect(paragraphs(cardTitled('Loss Ratio'))).toEqual(['31.5%', 'vs 40% target']);
    expect(paragraphs(cardTitled('Premium Growth'))).toEqual([
      '8%',
      'YoY increase',
      '$2.4M vs $875K Target',
    ]);
  });

  it.each(['View history', 'View trend'])(
    'AC-ACCT-06 "%s" shows the info toast "Not available in this demo"',
    async (name) => {
      await renderMetrics();

      await userEvent.click(screen.getByRole('button', { name: new RegExp(name) }));

      expect(
        TestBed.inject(ToastService)
          .toasts()
          .map(({ messageKey, kind }) => ({ messageKey, kind })),
      ).toEqual([{ messageKey: 'common.toast.notAvailable', kind: 'info' }]);
    },
  );
});
