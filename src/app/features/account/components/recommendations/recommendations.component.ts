import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { DataStateComponent } from '../../../../core/components/data-state/data-state.component';
import { IconComponent } from '../../../../shared/components/icon/icon.component';
import { RecommendationsStore } from '../../state/recommendations.store';
import { RECOMMENDATIONS_HEIGHT_PX } from './recommendations.constants';

/**
 * AI-Powered Recommendations: the account's recommendations with their Apply buttons (AC-ACCT-14).
 * Apply shows the item as Applied at once; the store puts it back when the change fails.
 */
@Component({
  selector: 'app-recommendations',
  imports: [DataStateComponent, IconComponent, TranslatePipe],
  templateUrl: './recommendations.component.html',
  providers: [RecommendationsStore],
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Recommendations {
  protected readonly store = inject(RecommendationsStore);
  protected readonly height = RECOMMENDATIONS_HEIGHT_PX;
}
