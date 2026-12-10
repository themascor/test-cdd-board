import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { defer, NEVER, Observable, of, throwError } from 'rxjs';

import type { PortfolioGoals as PortfolioGoalsData } from '@api/index';
import { ReferenceDataService } from '@core/data/reference-data.service';
import { provideTestTranslations } from '@testing/index';

import { PortfolioGoals } from './portfolio-goals.component';

const goals: PortfolioGoalsData = {
  lossRatio: { actual: 48.2, target: 55 },
  renewalRetention: { actual: 88, targetMin: 85, targetMax: 90 },
  newBusiness: { actual: 8_080_000, target: 12_000_000 },
  annualGwp: { actual: 28_400_000, target: 42_000_000 },
};

async function renderCard(portfolioGoals$: Observable<PortfolioGoalsData>) {
  return render(PortfolioGoals, {
    providers: [
      provideTestTranslations(),
      { provide: ReferenceDataService, useValue: { portfolioGoals$ } },
    ],
  });
}

describe('PortfolioGoals', () => {
  it('AC-DASH-06 shows the card title and the four goals, loss ratio first', async () => {
    await renderCard(of(goals));

    expect(await screen.findByRole('heading', { name: 'Portfolio goals' })).toBeTruthy();
    expect(screen.getAllByRole('meter').map((meter) => meter.getAttribute('aria-label'))).toEqual([
      'Portfolio loss ratio target: 48.2%, target 55%, -6.8% from target (good)',
      'Renewal retention: 88%, target 85-90%, on target',
      'New business target: $8.1M of $12M, 67%',
      'Annual GWP target: $28.4M of $42M, 68%',
    ]);
  });

  it('AC-DASH-06 AC-DASH-07 shows the values the API delivered on the indicators', async () => {
    await renderCard(of(goals));

    expect(await screen.findByText('TG:55%')).toBeTruthy();
    expect(screen.getByText('-6.8% (GOOD)')).toBeTruthy();
    expect(screen.getByText('TG:85-90%')).toBeTruthy();
    expect(screen.getByText('ON TARGET')).toBeTruthy();
    expect(screen.getByText('$12M')).toBeTruthy();
    expect(screen.getByText('$42M')).toBeTruthy();
  });

  it('AC-DASH-06 shows a busy skeleton while the goals load', async () => {
    await renderCard(NEVER);

    const skeleton = await screen.findByRole('status', { name: 'Loading' });
    expect(skeleton.getAttribute('aria-busy')).toBe('true');
    expect(screen.queryByRole('meter')).toBeNull();
  });

  it('AC-DASH-06 shows an error with Retry when the goals fail, and a Retry loads them', async () => {
    let requests = 0;
    await renderCard(
      defer(() => {
        requests += 1;
        return requests === 1 ? throwError(() => new Error('boom')) : of(goals);
      }),
    );

    await userEvent.click(await screen.findByRole('button', { name: 'Retry' }));

    expect(await screen.findAllByRole('meter')).toHaveLength(4);
    expect(requests).toBe(2);
  });

  it('AC-UI-21 AC-TEST-10 marks its loading section and sketches lines while the goals load', async () => {
    const { container } = await renderCard(NEVER);

    const section = container.querySelector('[data-loading-section="portfolio-goals"]');
    expect(section?.querySelector('[data-skeleton-line]')).not.toBeNull();
    expect(section?.querySelector('[data-skeleton-row]')).toBeNull();
  });
});
