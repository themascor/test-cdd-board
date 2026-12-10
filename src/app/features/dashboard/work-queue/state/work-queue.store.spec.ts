import { ApplicationRef, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { defer, NEVER, of, throwError } from 'rxjs';

import type { WorkQueueItem } from '@api/index';
import { ReferenceDataService } from '@core/data/reference-data.service';

import { WorkQueueStore } from './work-queue.store';

@Component({ template: '' })
class BlankPage {}

/** A work queue item, with the fields the tabs tell apart. */
function item(
  id: number,
  fields: Pick<WorkQueueItem, 'assigneeId' | 'status' | 'type'>,
): WorkQueueItem {
  return {
    id,
    priority: 'High',
    account: `Account ${String(id)}`,
    accountId: id,
    line: 'Cyber Liability',
    originator: 'Sam Masters',
    created: '2025-04-16',
    due: '2025-04-23',
    ...fields,
  };
}

// The session is user 1. Item 1 is assigned and a referral; 2 is assigned and completed; 3 is
// someone else's and pending; 4 is someone else's and a pending referral; 5 is someone else's.
const ITEMS: readonly WorkQueueItem[] = [
  item(1, { assigneeId: 1, status: 'New', type: 'Underwriter Referral' }),
  item(2, { assigneeId: 1, status: 'Completed', type: 'Email' }),
  item(3, { assigneeId: 2, status: 'Pending Review', type: 'Quote Request' }),
  item(4, { assigneeId: 3, status: 'Pending Review', type: 'Underwriter Referral' }),
  item(5, { assigneeId: 2, status: 'New', type: 'Email' }),
];

function createStore(workQueue$ = of(ITEMS)): { store: WorkQueueStore; router: Router } {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: '**', component: BlankPage }]),
      {
        provide: ReferenceDataService,
        useValue: { session$: of({ id: 1, name: 'Arthur', initials: 'AR' }), workQueue$ },
      },
      WorkQueueStore,
    ],
  });
  return { store: TestBed.inject(WorkQueueStore), router: TestBed.inject(Router) };
}

/** Lets the store's resources load the session and the work queue. */
async function settle(): Promise<void> {
  await TestBed.inject(ApplicationRef).whenStable();
}

describe('WorkQueueStore', () => {
  it('AC-DASH-01 AC-STATE-02 counts Assigned to me by assignee, Pending Review by status and Referrals by type (DEC-14)', async () => {
    const { store } = createStore();
    await TestBed.inject(Router).navigateByUrl('/');
    await settle();

    expect(store.counts()).toEqual({ assigned: 2, pending: 2, referrals: 2 });
  });

  it('AC-DASH-01 AC-STATE-02 a count stays 0 until the work queue has loaded', async () => {
    const { store } = createStore(NEVER);
    await TestBed.inject(Router).navigateByUrl('/');

    expect(store.counts()).toEqual({ assigned: 0, pending: 0, referrals: 0 });
    expect(store.rows()).toEqual([]);
  });

  it('AC-DASH-02 shows the Assigned to me tab when query param wq is missing or unknown', async () => {
    const { store, router } = createStore();

    await router.navigateByUrl('/');
    await settle();
    expect(store.tab()).toBe('assigned');
    expect(store.rows().map((row) => row.id)).toEqual([1, 2]);

    await router.navigateByUrl('/?wq=nonsense');
    expect(store.tab()).toBe('assigned');
  });

  it('AC-DASH-02 reads the selected tab from query param wq and shows only its rows', async () => {
    const { store, router } = createStore();

    await router.navigateByUrl('/?wq=pending');
    await settle();
    expect(store.tab()).toBe('pending');
    expect(store.rows().map((row) => row.id)).toEqual([3, 4]);

    await router.navigateByUrl('/?wq=referrals');
    expect(store.tab()).toBe('referrals');
    expect(store.rows().map((row) => row.id)).toEqual([1, 4]);
  });

  it('AC-DASH-02 AC-STATE-01 selecting a tab writes it to query param wq and keeps the other params', async () => {
    const { store, router } = createStore();
    await router.navigateByUrl('/?other=1');
    await settle();

    store.select('referrals');
    await vi.waitFor(() => {
      expect(router.url).toBe('/?other=1&wq=referrals');
    });

    expect(store.tab()).toBe('referrals');
    expect(store.rows().map((row) => row.id)).toEqual([1, 4]);
  });

  it('AC-DATA-11 is loading until the cached work queue arrives, then neither failed nor empty', async () => {
    const { store } = createStore(NEVER);
    await TestBed.inject(Router).navigateByUrl('/');

    expect(store.loading()).toBe(true);
    expect(store.failed()).toBe(false);
    expect(store.empty()).toBe(false);
  });

  it('AC-DATA-11 stops loading once the cached work queue has arrived', async () => {
    const { store } = createStore();
    await TestBed.inject(Router).navigateByUrl('/');
    await settle();

    expect(store.loading()).toBe(false);
    expect(store.failed()).toBe(false);
    expect(store.empty()).toBe(false);
  });

  it('AC-DATA-11 fails when the cached work queue fails, and a retry asks it again', async () => {
    let requests = 0;
    const { store, router } = createStore(
      defer(() => {
        requests += 1;
        return requests === 1 ? throwError(() => new Error('boom')) : of(ITEMS);
      }),
    );
    await router.navigateByUrl('/');
    await settle();
    expect(store.failed()).toBe(true);
    expect(store.loading()).toBe(false);
    expect(store.rows()).toEqual([]);

    store.retry();
    await settle();

    expect(requests).toBe(2);
    expect(store.failed()).toBe(false);
    expect(store.counts()).toEqual({ assigned: 2, pending: 2, referrals: 2 });
  });

  it('AC-DATA-11 is empty on a tab with no items while the other tabs still count theirs', async () => {
    const { store, router } = createStore(
      of(ITEMS.filter((workItem) => workItem.type !== 'Underwriter Referral')),
    );
    await router.navigateByUrl('/?wq=referrals');
    await settle();

    expect(store.empty()).toBe(true);
    expect(store.counts()).toEqual({ assigned: 1, pending: 1, referrals: 0 });

    await router.navigateByUrl('/?wq=assigned');
    expect(store.empty()).toBe(false);
  });
});
