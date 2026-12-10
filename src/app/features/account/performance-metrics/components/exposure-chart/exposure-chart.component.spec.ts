import { signal } from '@angular/core';
import { render, screen, within } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import type { Policy } from '@api/index';
import { MARINE_CARGO_POLICY } from '@features/account/data/account.fixture';
import { skeletonShapeOf } from '@features/account/data/skeleton-shape.fixture';
import { AccountStore } from '@features/account/state/account.store';
import { provideTestTranslations } from '@testing/index';

import { ExposureChart } from './exposure-chart.component';

function policy(id: number, lob: string, premium: number): Policy {
  return { ...MARINE_CARGO_POLICY, id, lob, premium };
}

/** The design's three policies (D-ACCT.performance-metrics): 625,000 + 175,000 + 75,000. */
const DESIGN_POLICIES = [
  policy(1, 'Marine Cargo', 625000),
  policy(2, 'General Liability', 175000),
  policy(3, 'Workers Comp', 75000),
];

/** The seed's five policies of Maritime Logistics Corp: 1,214,829.83 in all. */
const SEED_POLICIES = [
  policy(1, 'Marine Cargo', 625000),
  policy(2, 'General Liability', 175000),
  policy(3, 'Workers Comp', 75000),
  policy(4, 'Property', 64829.83),
  policy(5, 'Umbrella', 275000),
];

interface StoreState {
  policies?: readonly Policy[];
  loading?: boolean;
  failed?: boolean;
}

async function renderChart(state: StoreState = {}) {
  const policies = signal<readonly Policy[]>(state.policies ?? DESIGN_POLICIES);
  const reloadPolicies = vi.fn();
  const store = {
    policies,
    policiesLoading: signal(state.loading ?? false),
    policiesFailed: signal(state.failed ?? false),
    reloadPolicies,
  };
  const view = await render(ExposureChart, {
    providers: [provideTestTranslations(), { provide: AccountStore, useValue: store }],
  });
  return { ...view, policies, reloadPolicies };
}

/** The labels drawn beside the bars, top to bottom. */
function barLabels(container: HTMLElement): string[] {
  return [...container.querySelectorAll('[data-bar]')].map((bar) => bar.textContent.trim());
}

describe('ExposureChart', () => {
  it('AC-ACCT-07 labels the three lines "<Line>: <share>%" with at most one decimal, as in the design (71.4%, 20%, 8.6%)', async () => {
    const { container } = await renderChart();

    expect(screen.getByRole('heading', { level: 3, name: 'Exposure Distribution' })).toBeTruthy();
    expect(barLabels(container)).toEqual([
      'Marine Cargo: 71.4%',
      'General Liability: 20%',
      'Workers Comp: 8.6%',
    ]);
  });

  it('AC-ACCT-07 charts only the three lines with the largest share of the total premium of all the policies, largest first', async () => {
    const { container } = await renderChart({ policies: SEED_POLICIES });

    expect(barLabels(container)).toEqual([
      'Marine Cargo: 51.4%',
      'Umbrella: 22.6%',
      'General Liability: 14.4%',
    ]);
  });

  it("AC-ACCT-07 adds up a line's policies into one bar", async () => {
    const { container } = await renderChart({
      policies: [
        policy(1, 'Property', 100),
        policy(2, 'Marine Cargo', 150),
        policy(3, 'Property', 250),
      ],
    });

    expect(barLabels(container)).toEqual(['Property: 70%', 'Marine Cargo: 30%']);
  });

  it('AC-ACCT-07 charts fewer than three lines when the account has fewer', async () => {
    const { container } = await renderChart({ policies: [policy(1, 'Marine Cargo', 80)] });

    expect(barLabels(container)).toEqual(['Marine Cargo: 100%']);
  });

  it("AC-ACCT-07 follows the store's policies when they change", async () => {
    const { container, policies, fixture } = await renderChart();

    policies.set([policy(1, 'Umbrella', 1), policy(2, 'Property', 3)]);
    await fixture.whenStable();

    expect(barLabels(container)).toEqual(['Property: 75%', 'Umbrella: 25%']);
  });

  it('AC-ACCT-07 draws each bar as long as its share of the total premium', async () => {
    const { container } = await renderChart();

    const fills = [...container.querySelectorAll<HTMLElement>('[data-fill]')];

    expect(fills.map((fill) => fill.style.width)).toEqual(['71.4%', '20%', '8.6%']);
  });

  it('AC-ACCT-07 AC-CHART-02 lists the values of the chart in a table named "Exposure Distribution"', async () => {
    await renderChart();

    const table = screen.getByRole('table', { name: 'Exposure Distribution' });

    expect(
      within(table)
        .getAllByRole('row')
        .map((row) => [...row.children].map((cell) => cell.textContent.trim())),
    ).toEqual([
      ['Line', 'Share'],
      ['Marine Cargo', '71.4%'],
      ['General Liability', '20%'],
      ['Workers Comp', '8.6%'],
    ]);
  });

  it("AC-ACCT-24 AC-CHART-02 keeps a long line name whole in the bar's label, beside its track, and in the table", async () => {
    const longLine = 'Environmental Impairment Liability and Pollution Legal Expense';
    const { container } = await renderChart({
      policies: [policy(1, longLine, 300), policy(2, 'Marine Cargo', 100)],
    });

    const [bar] = container.querySelectorAll('[data-bar]');
    const track = bar?.querySelector('[data-track]');
    const label = bar?.querySelector('[data-label]');

    expect(label?.textContent.trim()).toBe(`${longLine}: 75%`);
    expect(track?.nextElementSibling).toBe(label);
    expect(
      within(screen.getByRole('table')).getByRole('rowheader', { name: longLine }),
    ).toBeTruthy();
  });

  it('AC-ACCT-07 shows an empty message when the account has no policy premium', async () => {
    await renderChart({ policies: [] });

    expect(screen.getByText('No policy premium to show.')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('AC-ACCT-07 shows a busy skeleton while the policies load', async () => {
    await renderChart({ loading: true, policies: [] });

    expect(screen.getByRole('status', { name: 'Loading' }).getAttribute('aria-busy')).toBe('true');
  });

  it('AC-UI-21 AC-TEST-10 the loading Exposure Distribution is a lines skeleton marked exposure-distribution', async () => {
    const { container } = await renderChart({ loading: true, policies: [] });

    expect(skeletonShapeOf(container, 'exposure-distribution')).toBe('lines');
  });

  it('AC-ACCT-07 shows an error with Retry when the policies fail, and Retry loads them again', async () => {
    const { reloadPolicies } = await renderChart({ failed: true, policies: [] });

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(reloadPolicies).toHaveBeenCalledOnce();
  });
});
