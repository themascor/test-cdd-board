import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@ngx-translate/core';

import { ReferenceDataService } from '../../../../core/data/reference-data.service';
import { DataStateComponent } from '../../../../core/components/data-state/data-state.component';
import { CARD_HEIGHT_PX, IMPACT_DOT_CLASSES } from './market-intelligence.constants';

/** The Dashboard's Market intelligence card: the three newest news items with an impact dot. */
@Component({
  selector: 'app-market-intelligence',
  imports: [DataStateComponent, TranslatePipe],
  templateUrl: './market-intelligence.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MarketIntelligence {
  private readonly data = inject(ReferenceDataService);

  // The cached stream (AC-DATA-09): a Retry subscribes again, and a failed fetch isn't cached.
  private readonly news = rxResource({ stream: () => this.data.latestNews$ });

  protected readonly cardHeight = CARD_HEIGHT_PX;
  protected readonly dotClasses = IMPACT_DOT_CLASSES;

  protected readonly loading = this.news.isLoading;
  protected readonly failed = computed(() => this.news.status() === 'error');
  protected readonly items = computed(() => (this.news.hasValue() ? this.news.value() : []));
  protected readonly empty = computed(() => this.news.hasValue() && this.items().length === 0);

  /** Fetches the news again after a failure. */
  protected retry(): void {
    this.news.reload();
  }
}
