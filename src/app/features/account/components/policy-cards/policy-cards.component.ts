import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import type { Policy } from '../../../../api/generated';
import { DataStateComponent } from '../../../../core/components/data-state/data-state.component';
import { IconComponent } from '../../../../shared/components/icon/icon.component';
import { Money } from '../../../../shared/pipes/money/money';
import { ShortDate } from '../../../../shared/pipes/short-date/short-date';
import { SECTION_HEIGHT_PX } from './policy-cards.constants';
import { lineStyle } from './policy-cards.view';

/**
 * The Account page's Policies section: one card per policy of the account, in a row that scrolls
 * horizontally when it overflows (AC-ACCT-08).
 */
@Component({
  selector: 'app-policy-cards',
  imports: [DataStateComponent, IconComponent, Money, ShortDate, TranslatePipe],
  templateUrl: './policy-cards.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PolicyCards {
  /** The account's policies, in the order to show them. */
  readonly policies = input.required<readonly Policy[]>();
  /** The policies are loading. */
  readonly loading = input(false);
  /** The policies failed to load. */
  readonly failed = input(false);
  /** Emits when the person presses Retry. */
  readonly retry = output();

  protected readonly height = SECTION_HEIGHT_PX;

  /** Each policy with how to draw its line. */
  protected readonly cards = computed(() =>
    this.policies().map((policy) => ({ id: policy.id, policy, style: lineStyle(policy.lob) })),
  );
}
