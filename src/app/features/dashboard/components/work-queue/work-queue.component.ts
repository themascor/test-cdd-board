import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  viewChildren,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { WorkQueueStore } from '../../state/work-queue.store';
import { WorkQueueTable } from '../work-queue-table/work-queue-table.component';
import { PANEL_ID, tabElementId, WORK_QUEUE_TABS } from './work-queue.constants';

/**
 * The Dashboard's Work Queue card: the title, the tabs and the table of the selected tab
 * (AC-DASH-01, AC-DASH-02). The tabs are a `tablist` with a roving `tabindex`, and the table is
 * their `tabpanel` (AC-A11Y-07). The card provides its own store (AC-STATE-01, AD-06).
 */
@Component({
  selector: 'app-work-queue',
  imports: [TranslatePipe, WorkQueueTable],
  providers: [WorkQueueStore],
  templateUrl: './work-queue.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkQueue {
  protected readonly store = inject(WorkQueueStore);

  protected readonly tabs = WORK_QUEUE_TABS;
  protected readonly panelId = PANEL_ID;
  protected readonly tabElementId = tabElementId;

  private readonly tabButtons = viewChildren<ElementRef<HTMLButtonElement>>('tabButton');

  /**
   * Moves to another tab with the arrow keys, wrapping at the ends, or with Home and End: the
   * tab is selected and takes focus (AC-A11Y-07).
   */
  protected onKeydown(event: KeyboardEvent, index: number): void {
    const last = this.tabs.length - 1;
    const targets: Record<string, number | undefined> = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    };
    const target = targets[event.key] ?? -1;
    const tab = this.tabs[target];
    if (tab === undefined) return;
    event.preventDefault();
    this.store.select(tab.id);
    this.tabButtons()[target]?.nativeElement.focus();
  }
}
