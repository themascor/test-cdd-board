import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@ngx-translate/core';

import { ReferenceDataService } from '../../../../core/data/reference-data.service';
import { MarketIntelligence } from '../market-intelligence/market-intelligence.component';
import { MyAccounts } from '../my-accounts/my-accounts.component';
import { PortfolioGoals } from '../portfolio-goals/portfolio-goals.component';
import { QuickActions } from '../quick-actions/quick-actions.component';
import { WorkQueueTable } from '../work-queue-table/work-queue-table.component';

/**
 * The Dashboard's page frame (AD-05): the grid of its sections at the design's sizes. Quick
 * actions, Market intelligence and Portfolio goals live here; the other sections sit in fixed-size
 * slots that their own Tickets replace, each changing nothing else in this template.
 */
@Component({
  selector: 'app-dashboard-page',
  imports: [
    MarketIntelligence,
    MyAccounts,
    PortfolioGoals,
    QuickActions,
    TranslatePipe,
    WorkQueueTable,
  ],
  templateUrl: './dashboard-page.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardPage {
  private readonly data = inject(ReferenceDataService);
  private readonly workQueue = rxResource({ stream: () => this.data.workQueue$ });

  /** Every work queue item, once the cached work queue has loaded. */
  protected readonly workQueueItems = computed(() =>
    this.workQueue.hasValue() ? this.workQueue.value() : [],
  );
}
