import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { Observable } from 'rxjs';

import { provideDefaultClient } from '../../api/generated';
import type { NewsItem, PortfolioGoals, Session, WorkQueueItem } from '../../api/generated';
import { ReferenceDataService } from './reference-data.service';

const session: Session = { id: 1, name: 'Arthur', initials: 'AR' };
const news: NewsItem[] = [
  {
    id: 6,
    title: 'Cyber rates harden',
    source: 'Insurance Journal',
    publishedAt: '2025-04-28T09:00:00Z',
    impact: 'high',
  },
];
const goals: PortfolioGoals = {
  lossRatio: { actual: 48.2, target: 55 },
  renewalRetention: { actual: 88, targetMin: 85, targetMax: 90 },
  newBusiness: { actual: 8080000, target: 12000000 },
  annualGwp: { actual: 28400000, target: 42000000 },
};
const queue: WorkQueueItem[] = [
  {
    id: 1,
    type: 'Underwriter Referral',
    priority: 'High',
    account: 'NAMEX Tech Solutions',
    accountId: 1,
    line: 'Cyber Liability',
    originator: 'Sam Masters',
    status: 'New',
    created: '2025-04-16',
    due: '2025-04-23',
    assigneeId: 1,
  },
];

interface Resource {
  readonly name: string;
  readonly url: string;
  readonly body: object;
  readonly read: (data: ReferenceDataService) => Observable<unknown>;
}

const resources: Resource[] = [
  { name: 'session', url: '/api/session', body: session, read: (d) => d.session$ },
  {
    name: 'the three newest news items',
    url: '/api/news?_sort=publishedAt&_order=desc&_limit=3',
    body: news,
    read: (d) => d.latestNews$,
  },
  {
    name: 'portfolio goals',
    url: '/api/portfolioGoals',
    body: goals,
    read: (d) => d.portfolioGoals$,
  },
  { name: 'work queue', url: '/api/workQueue', body: queue, read: (d) => d.workQueue$ },
];

describe('ReferenceDataService', () => {
  let data: ReferenceDataService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideDefaultClient({ basePath: '/api' }),
      ],
    });
    data = TestBed.inject(ReferenceDataService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  describe.each(resources)('$name', ({ url, body, read }) => {
    it('AC-DATA-09 sends one request for many concurrent subscribers', () => {
      const received: unknown[] = [];
      read(data).subscribe((value) => received.push(value));
      read(data).subscribe((value) => received.push(value));
      read(data).subscribe((value) => received.push(value));

      http.expectOne(url).flush(body);

      expect(received).toEqual([body, body, body]);
    });

    it('AC-DATA-09 replays the loaded value to a later subscriber without a request', () => {
      read(data).subscribe();
      http.expectOne(url).flush(body);

      let later: unknown;
      read(data).subscribe((value) => (later = value));

      http.expectNone(url);
      expect(later).toEqual(body);
    });

    it('AC-DATA-09 keeps loading for the next reader after the first one unsubscribes', () => {
      read(data).subscribe().unsubscribe();
      const pending = http.expectOne(url);
      expect(pending.cancelled).toBe(false);
      pending.flush(body);

      let later: unknown;
      read(data).subscribe((value) => (later = value));

      http.expectNone(url);
      expect(later).toEqual(body);
    });

    it('AC-DATA-09 does not cache a failed fetch, so a Retry fetches again', () => {
      let failure: unknown;
      read(data).subscribe({ error: (e: unknown) => (failure = e) });
      http.expectOne(url).flush('boom', { status: 500, statusText: 'Server Error' });
      expect(failure).toBeDefined();

      let retried: unknown;
      read(data).subscribe((value) => (retried = value));
      http.expectOne(url).flush(body);

      expect(retried).toEqual(body);
    });
  });
});
