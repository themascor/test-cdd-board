import { ChangeDetectionStrategy, Component } from '@angular/core';

import { MarketIntelligence } from '../market-intelligence/market-intelligence.component';
import { PortfolioGoals } from '../portfolio-goals/portfolio-goals.component';
import { QuickActions } from '../quick-actions/quick-actions.component';
import { WorkQueue } from '../work-queue/work-queue.component';

/**
 * The Dashboard's page frame (AD-05): the grid of its sections at the design's sizes. Work
 * queue, Portfolio goals, Quick actions and Market intelligence live here; the other section
 * sits in a fixed-size slot that its own Ticket replaces, changing nothing else in this template.
 */
@Component({
  selector: 'app-dashboard-page',
  imports: [MarketIntelligence, PortfolioGoals, QuickActions, WorkQueue],
  templateUrl: './dashboard-page.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardPage {}
