import { ChangeDetectionStrategy, Component } from '@angular/core';

import { MarketIntelligence } from '@features/dashboard/market-intelligence/market-intelligence.component';
import { MyAccounts } from '@features/dashboard/my-accounts/my-accounts.component';
import { PortfolioGoals } from '@features/dashboard/portfolio-goals/portfolio-goals.component';
import { QuickActions } from '@features/dashboard/quick-actions/quick-actions.component';
import { WorkQueue } from '@features/dashboard/work-queue/work-queue.component';

import { WORK_QUEUE_SLOT_MIN_HEIGHT_PX } from './dashboard-page.constants';

/**
 * The Dashboard's page frame (AD-05): the grid of its sections. The design's heights are minimums
 * (AD-32), so a section that grows pushes the ones below it down. The Work Queue and My accounts
 * sit in slots, each changing nothing else in this template.
 */
@Component({
  selector: 'app-dashboard-page',
  imports: [MarketIntelligence, MyAccounts, PortfolioGoals, QuickActions, WorkQueue],
  templateUrl: './dashboard-page.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardPage {
  protected readonly workQueueMinHeight = WORK_QUEUE_SLOT_MIN_HEIGHT_PX;
}
