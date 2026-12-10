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
import { MARITIME_LOGISTICS } from '@features/account/data/account.fixture';
import { skeletonShapeOf } from '@features/account/data/skeleton-shape.fixture';
import { AccountStore } from '@features/account/state/account.store';
import { ROUTE_ACCOUNT } from '@features/account/state/account.tokens';
import { provideTestTranslations } from '@testing/index';

import { WinnabilityStore } from '../../state/winnability.store';
import { WinnabilitySummary } from './winnability-summary.component';

const WINNABILITY: Winnability = {
  id: 3,
  score: 82,
  level: 'Very Strong',
  position: { yourScore: 82, marketAvg: 68, topCompetitor: 88 },
  increasing: [],
  decreasing: [],
};

function score(id: number, date: string, value: number): WinnabilityScore {
  return { id, accountId: 3, date, score: value };
}

const SCORES: WinnabilityScore[] = [
  score(5, '2026-12-05', 83),
  score(1, '2026-10-05', 78),
  score(2, '2026-11-05', 79),
  score(3, '2026-11-20', 80),
  score(4, '2026-12-01', 81),
];

/** What the two endpoints answer: values, or whole streams to fail, never end or count requests. */
interface Answers {
  winnability?: Observable<Winnability>;
  scores?: Observable<WinnabilityScore[]>;
}

async function renderSummary(answers: Answers = {}) {
  return render(WinnabilitySummary, {
    providers: [
      provideTestTranslations(),
      { provide: ROUTE_ACCOUNT, useValue: of(MARITIME_LOGISTICS) },
      {
        provide: PoliciesService,
        useValue: { listPolicies: () => of([]) },
      },
      {
        provide: WinnabilityService,
        useValue: { getWinnability: () => answers.winnability ?? of(WINNABILITY) },
      },
      {
        provide: WinnabilityScoresService,
        useValue: { listWinnabilityScores: () => answers.scores ?? of(SCORES) },
      },
      AccountStore,
      WinnabilityStore,
    ],
  });
}

/** The card a heading titles, by the heading's name. */
function card(name: string): HTMLElement {
  const heading = screen.getByRole('heading', { name });
  const section = heading.closest('section');
  if (!section) throw new Error(`${name} is not in a card`);
  return section;
}

/** The rows of a card's chart table, as label and value. */
function tableRows(root: HTMLElement): string[][] {
  return [...root.querySelectorAll('tbody tr')].map((row) =>
    [...row.querySelectorAll('th, td')].map((cell) => cell.textContent.trim()),
  );
}

describe('WinnabilitySummary', () => {
  it('AC-ACCT-12 titles the panel Winnability, as a section heading', async () => {
    await renderSummary();

    expect(await screen.findByRole('heading', { level: 2, name: 'Winnability' })).toBeTruthy();
  });

  it('AC-ACCT-12 shows the Overall Score as a percentage with the level chip', async () => {
    await renderSummary();
    await screen.findByRole('heading', { name: 'Overall Score' });
    const overall = card('Overall Score');

    expect(within(overall).getByText('82%')).toBeTruthy();
    expect(within(overall).getByText('Very Strong')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 3, name: 'Overall Score' })).toBeTruthy();
  });

  it('AC-ACCT-12 shows a Historical trend point per month, the mean of that month, the current month labelled Now', async () => {
    await renderSummary();
    await screen.findByRole('heading', { name: 'Historical trend' });
    const trend = card('Historical trend');

    expect(tableRows(trend)).toEqual([
      ['Oct', '78%'],
      ['Nov', '79.5%'],
      ['Now', '82%'],
    ]);
    expect(
      [...trend.querySelectorAll('svg text')].map((label) => label.textContent.trim()),
    ).toEqual(['Oct', 'Nov', 'Now']);
  });

  it('AC-MANAGE-15 the Historical trend card shows an empty state for an account without scores', async () => {
    await renderSummary({ scores: of([]) });
    await screen.findByRole('heading', { name: 'Historical trend' });
    const trend = card('Historical trend');

    expect(within(trend).getByText('No scores to show.')).toBeTruthy();
    expect(trend.querySelector('svg')).toBeNull();
  });

  it('AC-ACCT-12 draws the Historical trend line chart, rising with the means', async () => {
    await renderSummary();
    await screen.findByRole('heading', { name: 'Historical trend' });
    const trend = card('Historical trend');

    expect(trend.querySelector('path[data-line]')?.getAttribute('d')).toBe(
      'M16 44 L156 28.25 L296 2',
    );
  });

  it('AC-ACCT-12 labels a one-month history Now', async () => {
    await renderSummary({ scores: of([score(1, '2026-12-05', 83)]) });
    await screen.findByRole('heading', { name: 'Historical trend' });

    expect(tableRows(card('Historical trend'))).toEqual([['Now', '83%']]);
  });

  it('AC-ACCT-12 shows the Position bars for your score, the market average and the top competitor', async () => {
    await renderSummary();
    await screen.findByRole('heading', { name: 'Position' });
    const position = card('Position');

    expect(within(position).getByText('Your score: 82%')).toBeTruthy();
    expect(within(position).getByText('Market Avg: 68%')).toBeTruthy();
    expect(within(position).getByText('Top competitor: 88%')).toBeTruthy();
    expect(tableRows(position)).toEqual([
      ['Your score', '82%'],
      ['Market Avg', '68%'],
      ['Top competitor', '88%'],
    ]);
  });

  it('AC-CHART-02 names each chart table after its card', async () => {
    await renderSummary();

    expect(await screen.findByRole('table', { name: 'Historical trend' })).toBeTruthy();
    expect(screen.getByRole('table', { name: 'Position' })).toBeTruthy();
  });

  it('AC-DATA-11 shows a busy skeleton until both requests have answered', async () => {
    await renderSummary({ scores: NEVER });

    const skeleton = await screen.findByRole('status', { name: 'Loading' });
    expect(skeleton.getAttribute('aria-busy')).toBe('true');
    expect(screen.queryByRole('heading', { name: 'Winnability' })).toBeNull();
  });

  it('AC-UI-21 AC-TEST-10 the loading Winnability summary is a lines skeleton marked winnability-summary', async () => {
    const { container } = await renderSummary({ scores: NEVER });

    expect(skeletonShapeOf(container, 'winnability-summary')).toBe('lines');
  });

  it('AC-DATA-11 shows an error with Retry when a request fails, and asks for both again on Retry', async () => {
    let requests = 0;
    await renderSummary({
      winnability: defer(() => {
        requests += 1;
        return requests === 1 ? throwError(() => new Error('boom')) : of(WINNABILITY);
      }),
    });

    await userEvent.click(await screen.findByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Winnability' })).toBeTruthy();
    expect(requests).toBe(2);
  });
});
