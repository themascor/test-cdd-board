import { inject, Injectable } from '@angular/core';
import { shareReplay } from 'rxjs';

import {
  NewsService,
  PortfolioGoalsService,
  SessionService,
  WorkQueueService,
} from '../../api/generated';

/** How many news items the Dashboard's News card shows (AC-DASH-09). */
const LATEST_NEWS_COUNT = 3;

/**
 * Shares one fetch with every reader, now and later. `refCount: false` keeps the request going
 * when the first reader leaves before it answers. A failed fetch isn't replayed: `shareReplay`
 * resets on error, so the next reader (a Retry) sends a new request.
 */
const cached = shareReplay({ bufferSize: 1, refCount: false });

/**
 * The reference data every page reads: the session, the latest news, the portfolio goals and the
 * work queue. Each is fetched once and shared (AC-DATA-09), through the generated services only
 * (AD-07). Later Tickets read these streams, never the generated services, for these four.
 */
@Injectable({ providedIn: 'root' })
export class ReferenceDataService {
  private readonly sessionApi = inject(SessionService);
  private readonly newsApi = inject(NewsService);
  private readonly goalsApi = inject(PortfolioGoalsService);
  private readonly workQueueApi = inject(WorkQueueService);

  /** The signed-in user. */
  readonly session$ = this.sessionApi.getSession().pipe(cached);

  /** The three newest news items, newest first. */
  readonly latestNews$ = this.newsApi
    .listNewsItems('publishedAt', 'desc', LATEST_NEWS_COUNT)
    .pipe(cached);

  /** The portfolio goals. */
  readonly portfolioGoals$ = this.goalsApi.getPortfolioGoals().pipe(cached);

  /** Every work queue item, in the Mock API's order. */
  readonly workQueue$ = this.workQueueApi.listWorkQueueItems().pipe(cached);
}
