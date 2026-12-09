import { FocusKeyManager } from '@angular/cdk/a11y';
import { ChangeDetectionStrategy, Component, inject, Injector, viewChildren } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@ngx-translate/core';

import { WorkQueueTable } from './components/work-queue-table/work-queue-table.component';
import { WorkQueueStore } from './state/work-queue.store';
import { WorkQueueTabItem } from './work-queue-tab.directive';
import { PANEL_ID, tabElementId, WORK_QUEUE_TABS } from './work-queue.constants';

/**
 * The Dashboard's Work Queue card: the title, the tabs and the table of the selected tab
 * (AC-DASH-01, AC-DASH-02). The tabs are a `tablist` with a roving `tabindex`, moved with the
 * arrow keys, Home and End by a CDK `FocusKeyManager` (AD-15), and the table is their `tabpanel`
 * (AC-A11Y-07). The card provides its own store (AC-STATE-01, AD-06).
 */
@Component({
  selector: 'app-work-queue',
  imports: [TranslatePipe, WorkQueueTable, WorkQueueTabItem],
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

  private readonly tabItems = viewChildren(WorkQueueTabItem);

  /** Moves focus between the tabs with the arrow keys (wrapping), Home and End (AC-A11Y-07). */
  private readonly keys = new FocusKeyManager<WorkQueueTabItem>(
    this.tabItems,
    inject(Injector),
  ).withWrap();

  constructor() {
    // A key moves focus to a tab and selects it, so a focused tab is always the selected one.
    this.keys.change.pipe(takeUntilDestroyed()).subscribe((index) => {
      const tab = this.tabs[index];
      if (tab) this.store.select(tab.id);
    });
  }

  /**
   * Moves focus with the arrow keys, Home and End, through the key manager. Keys are read from
   * `event.key`, as the select does, rather than through the manager's own deprecated `keyCode`
   * handler.
   */
  protected onKeydown(event: KeyboardEvent): void {
    switch (event.key) {
      case 'ArrowRight':
        this.keys.setNextItemActive();
        break;
      case 'ArrowLeft':
        this.keys.setPreviousItemActive();
        break;
      case 'Home':
        this.keys.setFirstItemActive();
        break;
      case 'End':
        this.keys.setLastItemActive();
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  /** Follows the tab that has focus, however it got it, so the next key starts from there. */
  protected onTabFocus(index: number): void {
    this.keys.updateActiveItem(index);
  }
}
