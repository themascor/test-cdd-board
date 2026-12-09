import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { DataStateComponent } from '../../../../core/components/data-state/data-state.component';
import { BarChart } from '../../../../shared/components/bar-chart/bar-chart.component';
import { LineChart } from '../../../../shared/components/line-chart/line-chart.component';
import { WinnabilityStore } from '../../state/winnability.store';
import { DOTS, LABEL_KEYS, PERCENT, SUMMARY_HEIGHT_PX } from './winnability-summary.constants';
import { buildPositionBars, buildTrendPoints } from './winnability-summary.view';

/**
 * The Winnability panel's title and its three cards: Overall Score, Historical trend and Position
 * (AC-ACCT-12). Reads the winnability store Account Details provides.
 */
@Component({
  selector: 'app-winnability-summary',
  imports: [BarChart, DataStateComponent, LineChart, TranslatePipe],
  templateUrl: './winnability-summary.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WinnabilitySummary {
  protected readonly store = inject(WinnabilityStore);
  protected readonly height = SUMMARY_HEIGHT_PX;
  protected readonly dots = DOTS;

  // The charts take their labels already translated, so the ones TypeScript builds follow the language.
  private readonly labels = toSignal(inject(TranslateService).stream(Object.values(LABEL_KEYS)), {
    initialValue: {},
  });

  /** The Overall Score as a percentage (`82%`). */
  protected readonly scoreText = computed(() => PERCENT.transform(this.store.winnability()?.score));

  protected readonly trendPoints = computed(() =>
    buildTrendPoints(this.store.monthlyMeans(), this.label(LABEL_KEYS.now)),
  );

  protected readonly positionBars = computed(() => {
    const winnability = this.store.winnability();
    return winnability
      ? buildPositionBars(winnability.position, {
          yourScore: this.label(LABEL_KEYS.yourScore),
          marketAvg: this.label(LABEL_KEYS.marketAvg),
          topCompetitor: this.label(LABEL_KEYS.topCompetitor),
        })
      : [];
  });

  private label(key: string): string {
    const text = (this.labels() as Record<string, unknown>)[key];
    return typeof text === 'string' ? text : '';
  }
}
