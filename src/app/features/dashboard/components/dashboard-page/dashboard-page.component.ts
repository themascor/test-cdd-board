import { ChangeDetectionStrategy, Component } from '@angular/core';

import { MarketIntelligence } from '../market-intelligence/market-intelligence.component';
import { PortfolioGoals } from '../portfolio-goals/portfolio-goals.component';
import { QuickActions } from '../quick-actions/quick-actions.component';
import { WorkQueue } from '../work-queue/work-queue.component';

/**
 * The Dashboard's page frame (AD-05): the grid of its sections at the design's sizes. Quick
 * actions, Market intelligence and Portfolio goals live here; the other sections sit in fixed-size
 * slots that their own Tickets replace, each changing nothing else in this template.
 */
@Component({
  selector: 'app-dashboard-page',
  imports: [MarketIntelligence, PortfolioGoals, QuickActions, WorkQueue],
  templateUrl: './dashboard-page.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardPage {}
