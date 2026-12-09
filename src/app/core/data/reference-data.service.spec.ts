import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { Observable } from 'rxjs';

import { BASE_PATH_DEFAULT } from '@api/index';
import type { NewsItem, PortfolioGoals, Session, WorkQueueItem } from '@api/index';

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

const resources: readonly {
  name: string;
  url: string;
  body: object;
  read: (data: ReferenceDataService) => Observable<unknown>;
}[] = [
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
        { provide: BASE_PATH_DEFAULT, useValue: '/api' },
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

  describe('the work queue reload', () => {
    const afterDelete: WorkQueueItem[] = [];

    it('AC-MANAGE-14 fetches the work queue again and gives the new value to current and later readers', () => {
      const current: unknown[] = [];
      data.workQueue$.subscribe((value) => current.push(value));
      http.expectOne('/api/workQueue').flush(queue);

      data.reloadWorkQueue();
      http.expectOne('/api/workQueue').flush(afterDelete);

      let later: unknown;
      data.workQueue$.subscribe((value) => (later = value));
      http.expectNone('/api/workQueue');
      expect(current).toEqual([queue, afterDelete]);
      expect(later).toEqual(afterDelete);
    });

    it('AC-MANAGE-14 keeps the old value for its readers while the reload is in flight, and when it fails', () => {
      const current: unknown[] = [];
      let failure: unknown;
      data.workQueue$.subscribe({
        next: (value) => current.push(value),
        error: (e: unknown) => (failure = e),
      });
      http.expectOne('/api/workQueue').flush(queue);

      data.reloadWorkQueue();
      expect(current).toEqual([queue]);
      http.expectOne('/api/workQueue').flush('boom', { status: 500, statusText: 'Server Error' });

      expect(failure).toBeUndefined();
      let later: unknown;
      data.workQueue$.subscribe((value) => (later = value));
      http.expectNone('/api/workQueue');
      expect(later).toEqual(queue);
    });

    it('AC-MANAGE-14 a reload that fails before the first value arrived reaches the readers as an error', () => {
      let failure: unknown;
      data.workQueue$.subscribe({ error: (e: unknown) => (failure = e) });
      http.expectOne('/api/workQueue');

      data.reloadWorkQueue();
      http.expectOne('/api/workQueue').flush('boom', { status: 500, statusText: 'Server Error' });

      expect(failure).toBeDefined();
    });

    it('AC-MANAGE-14 a reload before anyone has read the work queue costs no extra request', () => {
      data.reloadWorkQueue();
      http.expectNone('/api/workQueue');

      data.workQueue$.subscribe();
      http.expectOne('/api/workQueue').flush(queue);
    });
  });
});
