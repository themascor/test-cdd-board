import { inject, Injectable } from '@angular/core';
import {
  catchError,
  EMPTY,
  shareReplay,
  startWith,
  Subject,
  switchMap,
  tap,
  throwError,
} from 'rxjs';

import { NewsService, PortfolioGoalsService, SessionService, WorkQueueService } from '@api/index';

/** How many news items the Dashboard's News card shows (AC-DASH-09). */
const LATEST_NEWS_COUNT = 3;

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

  // Each stream shares its own fetch with every reader, now and later. `refCount: false` keeps the
  // request going when the first reader leaves before it answers; a failed fetch isn't replayed
  // (`shareReplay` resets on error), so the next reader, a Retry, sends a new request.

  /** The signed-in user. */
  readonly session$ = this.sessionApi
    .getSession()
    .pipe(shareReplay({ bufferSize: 1, refCount: false }));

  /** The three newest news items, newest first. */
  readonly latestNews$ = this.newsApi
    .listNewsItems('publishedAt', 'desc', LATEST_NEWS_COUNT)
    .pipe(shareReplay({ bufferSize: 1, refCount: false }));

  /** The portfolio goals. */
  readonly portfolioGoals$ = this.goalsApi
    .getPortfolioGoals()
    .pipe(shareReplay({ bufferSize: 1, refCount: false }));

  private readonly workQueueReloads = new Subject<void>();
  /** The work queue has a value its readers hold, so a reload that fails has one to keep. */
  private workQueueHeld = false;

  /**
   * Every work queue item, in the Mock API's order. A reload (AD-23) sends the new list to every
   * reader, now and later. A reload that fails keeps the list the readers have, since the error
   * toast has said so; while there is no list yet, its failure reaches the readers as the first
   * fetch's would, so they can retry.
   */
  readonly workQueue$ = this.workQueueReloads.pipe(
    startWith(undefined),
    switchMap(() =>
      this.workQueueApi.listWorkQueueItems().pipe(
        tap(() => {
          this.workQueueHeld = true;
        }),
        catchError((error: unknown) => {
          if (!this.workQueueHeld) return throwError(() => error);
          return EMPTY;
        }),
      ),
    ),
    shareReplay({ bufferSize: 1, refCount: false }),
  );

  /** Fetches the work queue again and replays the new value to every reader (AD-23). */
  reloadWorkQueue(): void {
    this.workQueueReloads.next();
  }
}
