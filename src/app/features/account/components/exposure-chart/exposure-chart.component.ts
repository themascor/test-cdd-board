import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { DataStateComponent } from '../../../../core/components/data-state/data-state.component';
import { ChartTable } from '../../../../shared/components/chart-table/chart-table.component';
import { AccountStore } from '../../state/account.store';
import { CARD_HEIGHT_PX, EXPOSURE_LINES, PERCENT } from './exposure-chart.constants';
import { topExposureShares } from './exposure-chart.view';
import type { ExposureBar } from './models/exposure-bar.model';

/**
 * The Exposure Distribution card: the three lines with the largest share of the account's total
 * policy premium, computed in the client from the account store's policies (AC-ACCT-07, DEC-22).
 * It renders `<app-chart-table>`, the text alternative that lists its values (AC-CHART-02).
 */
@Component({
  selector: 'app-exposure-chart',
  imports: [ChartTable, DataStateComponent, TranslatePipe],
  templateUrl: './exposure-chart.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExposureChart {
  protected readonly store = inject(AccountStore);
  protected readonly height = CARD_HEIGHT_PX;

  private readonly shares = computed(() =>
    topExposureShares(this.store.policies(), EXPOSURE_LINES),
  );

  protected readonly bars = computed<readonly ExposureBar[]>(() =>
    this.shares().map(({ line, share }) => ({
      id: line,
      line,
      shareText: PERCENT.transform(share),
    })),
  );

  protected readonly rows = computed(() =>
    this.bars().map(({ id, line, shareText }) => ({ id, label: line, valueText: shareText })),
  );
}
