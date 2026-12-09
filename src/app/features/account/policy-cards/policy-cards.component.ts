import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { DataStateComponent } from '@shared/components/data-state/data-state.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import { Money } from '@shared/pipes/money/money';
import { ShortDate } from '@shared/pipes/short-date/short-date';

import { lineStyle } from '../data/line-style.utils';
import { AccountStore } from '../state/account.store';
import { SECTION_HEIGHT_PX } from './policy-cards.constants';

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
  private readonly store = inject(AccountStore);

  /** The account's policies, in the order to show them. */
  protected readonly policies = this.store.policies;
  /** The policies are loading. */
  protected readonly loading = this.store.policiesLoading;
  /** The policies failed to load. */
  protected readonly failed = this.store.policiesFailed;

  protected readonly height = SECTION_HEIGHT_PX;

  /** Each policy with how to draw its line. */
  protected readonly cards = computed(() =>
    this.policies().map((policy) => ({ id: policy.id, policy, style: lineStyle(policy.lob) })),
  );

  /** Loads the policies again, when the person presses Retry. */
  protected retry(): void {
    this.store.reloadPolicies();
  }
}
