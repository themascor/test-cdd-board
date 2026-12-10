import { render, screen, within } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { defer, NEVER, of, throwError, type Observable } from 'rxjs';

import {
  PoliciesService,
  WinnabilityScoresService,
  WinnabilityService,
  type Winnability,
  type WinnabilityScore,
} from '@api/index';
import { skeletonShapeOf } from '@features/account/data/skeleton-shape.fixture';
import { MARITIME_LOGISTICS } from '@features/account/data/account.fixture';
import { AccountStore } from '@features/account/state/account.store';
import { ROUTE_ACCOUNT } from '@features/account/state/account.tokens';
import { provideTestTranslations } from '@testing/index';

import { WinnabilityStore } from '../../state/winnability.store';
import { WinnabilityFactors } from './winnability-factors.component';

const WINNABILITY: Winnability = {
  id: 3,
  score: 82,
  level: 'Very Strong',
  position: { yourScore: 82, marketAvg: 68, topCompetitor: 88 },
  increasing: [
    { factor: 'Brokers relationship', impact: 28 },
    { factor: 'Loss history', impact: 14 },
  ],
  decreasing: [
    { factor: 'Premium pricing', impact: -24 },
    { factor: 'Total exposure', impact: -12 },
  ],
};

async function renderFactors(
  winnability: Observable<Winnability> = of(WINNABILITY),
  scores: Observable<WinnabilityScore[]> = of([]),
) {
  return render(WinnabilityFactors, {
    providers: [
      provideTestTranslations(),
      { provide: ROUTE_ACCOUNT, useValue: of(MARITIME_LOGISTICS) },
      { provide: PoliciesService, useValue: { listPolicies: () => of([]) } },
      { provide: WinnabilityService, useValue: { getWinnability: () => winnability } },
      { provide: WinnabilityScoresService, useValue: { listWinnabilityScores: () => scores } },
      AccountStore,
      WinnabilityStore,
    ],
  });
}

/** The card a heading titles, by the heading's name. */
async function card(name: string): Promise<HTMLElement> {
  const heading = await screen.findByRole('heading', { name });
  const section = heading.closest('section');
  if (!section) throw new Error(`${name} is not in a card`);
  return section;
}

/** The rows of a card's drawn bars: number, label and signed value. */
function rows(root: HTMLElement): string[][] {
  return [...root.querySelectorAll('[data-bar]')].map((row) => [
    row.querySelector('[data-bar-number]')?.textContent.trim() ?? '',
    row.querySelector('[data-bar-label]')?.textContent.trim() ?? '',
    row.querySelector('[data-bar-value]')?.textContent.trim() ?? '',
  ]);
}

describe('WinnabilityFactors', () => {
  it('AC-UI-21 AC-TEST-10 the loading Winnability factors is a rows skeleton marked winnability-factors', async () => {
    const { container } = await renderFactors(NEVER);

    expect(skeletonShapeOf(container, 'winnability-factors')).toBe('rows');
  });

  it('AC-ACCT-13 lists the increasing factors, numbered, each with its signed impact', async () => {
    await renderFactors();

    expect(rows(await card('Increasing Winnability'))).toEqual([
      ['1', 'Brokers relationship', '+28%'],
      ['2', 'Loss history', '+14%'],
    ]);
  });

  it('AC-ACCT-13 lists the decreasing factors, numbered, each with its signed impact', async () => {
    await renderFactors();

    expect(rows(await card('Decreasing Winnability'))).toEqual([
      ['1', 'Premium pricing', '-24%'],
      ['2', 'Total exposure', '-12%'],
    ]);
  });

  it("AC-ACCT-13 draws each bar as long as its impact's share of the card's largest impact", async () => {
    await renderFactors();

    const widths = async (name: string) =>
      [...(await card(name)).querySelectorAll('[data-bar] svg')].map((svg) =>
        svg.getAttribute('width'),
      );
    expect(await widths('Increasing Winnability')).toEqual(['274', '137']);
    expect(await widths('Decreasing Winnability')).toEqual(['274', '137']);
  });

  it('AC-ACCT-13 draws the increasing factors in the success colour and the decreasing ones in the warning colour', async () => {
    await renderFactors();

    const increasing = await card('Increasing Winnability');
    const decreasing = await card('Decreasing Winnability');
    expect(increasing.querySelector('[data-bar-number]')?.classList).toContain('text-success');
    expect(decreasing.querySelector('[data-bar-number]')?.classList).toContain('text-warning');
  });

  it('AC-ACCT-13 AC-CHART-02 gives each list a text alternative with its signed values', async () => {
    await renderFactors();

    const table = await screen.findByRole('table', { name: 'Increasing Winnability' });
    const cells = [...table.querySelectorAll('tbody tr')].map((row) =>
      [...row.querySelectorAll('th, td')].map((cell) => cell.textContent.trim()),
    );
    expect(cells).toEqual([
      ['Brokers relationship', '+28%'],
      ['Loss history', '+14%'],
    ]);
  });

  it('AC-ACCT-13 shows a failed load with a Retry that asks again', async () => {
    let calls = 0;
    await renderFactors(
      defer(() => {
        calls++;
        return calls === 1 ? throwError(() => new Error('boom')) : of(WINNABILITY);
      }),
    );

    await userEvent.click(await screen.findByRole('button', { name: 'Retry' }));

    expect(rows(await card('Increasing Winnability'))).toHaveLength(2);
    expect(calls).toBe(2);
  });

  it('AC-DATA-11 AC-ACCT-13 says so in a card whose list is empty, and still charts the other', async () => {
    await renderFactors(of({ ...WINNABILITY, decreasing: [] }));

    const decreasing = await card('Decreasing Winnability');
    expect(within(decreasing).getByText('No factors to show.')).toBeTruthy();
    expect(rows(decreasing)).toEqual([]);
    const increasing = await card('Increasing Winnability');
    expect(within(increasing).queryByText('No factors to show.')).toBeNull();
    expect(rows(increasing)).toHaveLength(2);
  });

  it('AC-ACCT-13 shows the factors although the score history fails to load', async () => {
    await renderFactors(
      of(WINNABILITY),
      throwError(() => new Error('boom')),
    );

    expect(rows(await card('Increasing Winnability'))).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });
});
