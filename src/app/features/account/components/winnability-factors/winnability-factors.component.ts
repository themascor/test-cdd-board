import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { DataStateComponent } from '../../../../core/components/data-state/data-state.component';
import { BarChart } from '../../../../shared/components/bar-chart/bar-chart.component';
import { IconComponent } from '../../../../shared/components/icon/icon.component';
import { WinnabilityStore } from '../../state/winnability.store';
import { FACTORS_HEIGHT_PX } from './winnability-factors.constants';
import { buildFactorBars, largestImpact } from './winnability-factors.view';

/**
 * Increasing and Decreasing Winnability: the factors from `GET /winnability/:accountId`, numbered,
 * each with a bar proportional to its impact and a signed label (AC-ACCT-13). Reads the
 * winnability store Account Details provides.
 */
@Component({
  selector: 'app-winnability-factors',
  imports: [BarChart, DataStateComponent, IconComponent, TranslatePipe],
  templateUrl: './winnability-factors.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WinnabilityFactors {
  protected readonly store = inject(WinnabilityStore);
  protected readonly height = FACTORS_HEIGHT_PX;

  protected readonly increasing = computed(() => {
    const factors = this.store.winnability()?.increasing ?? [];
    return { bars: buildFactorBars(factors), max: largestImpact(factors) };
  });

  protected readonly decreasing = computed(() => {
    const factors = this.store.winnability()?.decreasing ?? [];
    return { bars: buildFactorBars(factors), max: largestImpact(factors) };
  });
}
