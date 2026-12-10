import { computed, inject, Injectable, type Signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';

import type { WorkQueueItem } from '@api/index';
import { ReferenceDataService } from '@core/data/reference-data.service';

import type { WorkQueueTabId } from '../models/work-queue.model';
import { TAB_PARAM } from './work-queue.store.constants';
import { tabOf } from './work-queue.store.utils';

/**
 * The Work Queue card's state (AD-06): the selected tab, kept in query param `wq`, over the
 * cached work queue, giving each tab's count and the rows the selected tab shows (DEC-14).
 */
@Injectable()
export class WorkQueueStore {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly data = inject(ReferenceDataService);

  private readonly queryParams = toSignal(this.route.queryParamMap, { requireSync: true });
  private readonly session = rxResource({ stream: () => this.data.session$ });
  private readonly workQueue = rxResource({ stream: () => this.data.workQueue$ });

  /** Every work queue item, once the cached work queue has loaded. */
  private readonly items = computed(() =>
    this.workQueue.hasValue() ? this.workQueue.value() : [],
  );

  /** The items of each tab: assigned to the session's user, pending review, or referrals (DEC-14). */
  private readonly itemsByTab = computed<
    Readonly<Record<WorkQueueTabId, readonly WorkQueueItem[]>>
  >(() => {
    const items = this.items();
    const userId = this.session.hasValue() ? this.session.value().id : undefined;
    return {
      assigned: items.filter((item) => item.assigneeId === userId),
      pending: items.filter((item) => item.status === 'Pending Review'),
      referrals: items.filter((item) => item.type === 'Underwriter Referral'),
    };
  });

  /** The selected tab. */
  readonly tab: Signal<WorkQueueTabId> = computed(() => tabOf(this.queryParams().get(TAB_PARAM)));

  /** The number of items each tab holds. */
  readonly counts: Signal<Readonly<Record<WorkQueueTabId, number>>> = computed(() => {
    const byTab = this.itemsByTab();
    return {
      assigned: byTab.assigned.length,
      pending: byTab.pending.length,
      referrals: byTab.referrals.length,
    };
  });

  /** The items of the selected tab. */
  readonly rows: Signal<readonly WorkQueueItem[]> = computed(() => this.itemsByTab()[this.tab()]);

  /** The cached work queue is on its way (AC-DATA-11). */
  readonly loading: Signal<boolean> = computed(() => {
    throw new Error('not implemented');
  });

  /** The cached work queue failed to load (AC-DATA-11). */
  readonly failed: Signal<boolean> = computed(() => {
    throw new Error('not implemented');
  });

  /** The work queue loaded and the selected tab has no items (AC-DATA-11). */
  readonly empty: Signal<boolean> = computed(() => {
    throw new Error('not implemented');
  });

  /** Asks the cached work queue again after a failure (AC-DATA-11). */
  retry(): void {
    throw new Error('not implemented');
  }

  /** Selects a tab, which writes it to query param `wq`. */
  select(tab: WorkQueueTabId): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { [TAB_PARAM]: tab },
      queryParamsHandling: 'merge',
    });
  }
}
