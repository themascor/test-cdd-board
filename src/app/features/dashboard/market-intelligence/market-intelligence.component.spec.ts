import { render, screen, waitFor } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { defer, NEVER, Observable, of, throwError } from 'rxjs';

import type { NewsItem } from '@api/index';
import { ReferenceDataService } from '@core/data/reference-data.service';
import { provideTestTranslations } from '@testing/index';

import { MarketIntelligence } from './market-intelligence.component';

const high: NewsItem = {
  id: 1,
  title: 'Rate hardening in Cyber market - +15% YoY',
  source: 'Insurance Journal',
  publishedAt: '2025-04-28T09:00:00Z',
  impact: 'high',
};
const medium: NewsItem = {
  id: 2,
  title: 'New capacity entering Marine market',
  source: "Lloyd's List",
  publishedAt: '2025-04-27T14:30:00Z',
  impact: 'medium',
};
const low: NewsItem = {
  id: 3,
  title: 'Environmental regulatory changes in CA',
  source: 'Reuters',
  publishedAt: '2025-04-26T08:15:00Z',
  impact: 'low',
};

async function renderCard(latestNews$: Observable<NewsItem[]>) {
  return render(MarketIntelligence, {
    providers: [
      provideTestTranslations(),
      { provide: ReferenceDataService, useValue: { latestNews$ } },
    ],
  });
}

describe('MarketIntelligence', () => {
  it('AC-DASH-09 lists the news titles under the card title, newest first as delivered', async () => {
    await renderCard(of([high, medium, low]));

    expect(await screen.findByRole('heading', { name: 'Market intelligence' })).toBeTruthy();
    expect(screen.getAllByRole('listitem').map((item) => item.textContent.trim())).toEqual([
      high.title,
      medium.title,
      low.title,
    ]);
  });

  it('AC-DASH-09 shows only the title of an item, not its source or date', async () => {
    await renderCard(of([high]));

    await screen.findByText(high.title);
    expect(screen.queryByText(high.source)).toBeNull();
    expect(screen.queryByText(/2025/)).toBeNull();
  });

  it.each([
    ['high', high, 'bg-danger'],
    ['medium', medium, 'bg-warning'],
    ['low', low, 'bg-primary-strong'],
  ])('AC-DASH-09 the dot of a %s impact item is coloured %s', async (_impact, item, utility) => {
    const { container } = await renderCard(of([item]));
    await screen.findByText(item.title);

    const dot = container.querySelector('[data-impact-dot]');
    expect(dot?.classList.contains(utility)).toBe(true);
    expect(dot?.getAttribute('aria-hidden')).toBe('true');
  });

  it('AC-DASH-09 shows a busy skeleton while the news loads', async () => {
    await renderCard(NEVER);

    const skeleton = await screen.findByRole('status', { name: 'Loading' });
    expect(skeleton.getAttribute('aria-busy')).toBe('true');
    expect(screen.queryByRole('listitem')).toBeNull();
  });

  it('AC-DASH-09 shows an error with Retry when the news fails, and a Retry loads it', async () => {
    let requests = 0;
    await renderCard(
      defer(() => {
        requests += 1;
        return requests === 1 ? throwError(() => new Error('boom')) : of([high]);
      }),
    );

    await userEvent.click(await screen.findByRole('button', { name: 'Retry' }));

    expect(await screen.findByText(high.title)).toBeTruthy();
    expect(requests).toBe(2);
  });

  it('AC-DASH-09 says there is no news when the list is empty', async () => {
    await renderCard(of([]));

    expect(await screen.findByText('No market news right now.')).toBeTruthy();
    await waitFor(() => {
      expect(screen.queryByRole('listitem')).toBeNull();
    });
  });

  it('AC-UI-21 AC-TEST-10 marks its loading section and sketches rows while the news loads', async () => {
    const { container } = await renderCard(NEVER);

    const section = container.querySelector('[data-loading-section="market-intelligence"]');
    expect(section?.querySelector('[data-skeleton-row]')).not.toBeNull();
    expect(section?.querySelector('[data-skeleton-line]')).toBeNull();
  });
});
