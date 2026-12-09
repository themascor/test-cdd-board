import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@ngx-translate/core';

import { ReferenceDataService } from '@core/data/reference-data.service';
import { DataStateComponent } from '@shared/components/data-state/data-state.component';

import { GoalMeter } from './components/goal-meter/goal-meter.component';
import { Goal } from './components/goal-meter/models/goal.model';
import { CARD_HEIGHT_PX } from './portfolio-goals.constants';

/** The Dashboard's Portfolio goals card: four goal indicators from `GET /portfolioGoals`. */
@Component({
  selector: 'app-portfolio-goals',
  imports: [DataStateComponent, GoalMeter, TranslatePipe],
  templateUrl: './portfolio-goals.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PortfolioGoals {
  private readonly data = inject(ReferenceDataService);

  // The cached stream (AC-DATA-09): a Retry subscribes again, and a failed fetch isn't cached.
  private readonly goals = rxResource({ stream: () => this.data.portfolioGoals$ });

  protected readonly cardHeight = CARD_HEIGHT_PX;

  protected readonly loading = this.goals.isLoading;
  protected readonly failed = computed(() => this.goals.status() === 'error');

  /** The four indicators in the order the card shows them. */
  protected readonly meters = computed(() => {
    if (!this.goals.hasValue()) {
      return [];
    }
    const { lossRatio, renewalRetention, newBusiness, annualGwp } = this.goals.value();
    return [
      { id: 'loss-ratio', labelKey: 'lossRatio', goal: { kind: 'marker', ...lossRatio } },
      {
        id: 'retention',
        labelKey: 'renewalRetention',
        goal: { kind: 'band', ...renewalRetention },
      },
      { id: 'new-business', labelKey: 'newBusiness', goal: { kind: 'progress', ...newBusiness } },
      { id: 'annual-gwp', labelKey: 'annualGwp', goal: { kind: 'progress', ...annualGwp } },
    ] satisfies { id: string; labelKey: string; goal: Goal }[];
  });

  /** Fetches the goals again after a failure. */
  protected retry(): void {
    this.goals.reload();
  }
}
