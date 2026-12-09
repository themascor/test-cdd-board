import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { render, screen, within } from '@testing-library/angular';
import { of } from 'rxjs';

import { provideTestTranslations } from '../../../../../testing';
import {
  BASE_PATH_DEFAULT,
  type Winnability,
  type WinnabilityScore,
} from '../../../../api/generated';
import { MARITIME_LOGISTICS } from '../../data/account.fixture';
import { AccountStore } from '../../state/account.store';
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

async function renderSummary(
  options: { winnability?: Winnability; scores?: WinnabilityScore[]; flush?: boolean } = {},
) {
  const view = await render(WinnabilitySummary, {
    providers: [
      provideTestTranslations(),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: BASE_PATH_DEFAULT, useValue: '/api' },
      { provide: ActivatedRoute, useValue: { data: of({ account: MARITIME_LOGISTICS }) } },
      AccountStore,
      WinnabilityStore,
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  if (options.flush !== false) {
    http.expectOne('/api/winnability/3').flush(options.winnability ?? WINNABILITY);
    http.expectOne('/api/winnabilityScores?accountId=3').flush(options.scores ?? SCORES);
    await view.fixture.whenStable();
    view.detectChanges();
  }
  return { ...view, http };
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

    expect(screen.getByRole('heading', { level: 2, name: 'Winnability' })).toBeTruthy();
  });

  it('AC-ACCT-12 shows the Overall Score as a percentage with the level chip', async () => {
    await renderSummary();
    const overall = card('Overall Score');

    expect(within(overall).getByText('82%')).toBeTruthy();
    expect(within(overall).getByText('Very Strong')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 3, name: 'Overall Score' })).toBeTruthy();
  });

  it('AC-ACCT-12 shows a Historical trend point per month, the mean of that month, the current month labelled Now', async () => {
    await renderSummary();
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

  it('AC-ACCT-12 draws the Historical trend line chart, rising with the means', async () => {
    await renderSummary();
    const trend = card('Historical trend');

    expect(trend.querySelector('path[data-line]')?.getAttribute('d')).toBe(
      'M16 44 L156 28.25 L296 2',
    );
  });

  it('AC-ACCT-12 labels a one-month history Now', async () => {
    await renderSummary({ scores: [score(1, '2026-12-05', 83)] });

    expect(tableRows(card('Historical trend'))).toEqual([['Now', '83%']]);
  });

  it('AC-ACCT-12 shows the Position bars for your score, the market average and the top competitor', async () => {
    await renderSummary();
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

    expect(screen.getByRole('table', { name: 'Historical trend' })).toBeTruthy();
    expect(screen.getByRole('table', { name: 'Position' })).toBeTruthy();
  });

  it('AC-DATA-11 shows a busy skeleton until both requests have answered', async () => {
    await renderSummary({ flush: false });

    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(screen.queryByRole('heading', { name: 'Winnability' })).toBeNull();
  });

  it('AC-DATA-11 shows an error with Retry when a request fails, and asks for both again on Retry', async () => {
    const { http, fixture, detectChanges } = await renderSummary({ flush: false });
    http.expectOne('/api/winnability/3').flush({}, { status: 500, statusText: 'Server Error' });
    http.expectOne('/api/winnabilityScores?accountId=3').flush(SCORES);
    await fixture.whenStable();
    detectChanges();

    screen.getByRole('alert');
    screen.getByRole('button', { name: 'Retry' }).click();
    TestBed.tick();

    http.expectOne('/api/winnability/3').flush(WINNABILITY);
    http.expectOne('/api/winnabilityScores?accountId=3').flush(SCORES);
    await fixture.whenStable();
    detectChanges();
    expect(screen.getByRole('heading', { name: 'Winnability' })).toBeTruthy();
  });
});
