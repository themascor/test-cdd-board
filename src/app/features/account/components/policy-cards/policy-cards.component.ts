import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import type { Policy } from '../../../../api/generated';

/**
 * The Account page's Policies section: one card per policy of the account, in a row that scrolls
 * horizontally when it overflows (AC-ACCT-08).
 */
@Component({
  selector: 'app-policy-cards',
  template: '',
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
}
