import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import type { NewsItem, PortfolioGoals, Session, WorkQueueItem } from '../../api/generated';

/**
 * The reference data every page reads: the session, the latest news, the portfolio goals and the
 * work queue. Each is fetched once and shared (AC-DATA-09); a failed fetch isn't cached, so the
 * next reader (a Retry) fetches again.
 */
@Injectable({ providedIn: 'root' })
export class ReferenceDataService {
  get session$(): Observable<Session> {
    throw new Error('not implemented');
  }

  get latestNews$(): Observable<NewsItem[]> {
    throw new Error('not implemented');
  }

  get portfolioGoals$(): Observable<PortfolioGoals> {
    throw new Error('not implemented');
  }

  get workQueue$(): Observable<WorkQueueItem[]> {
    throw new Error('not implemented');
  }
}
