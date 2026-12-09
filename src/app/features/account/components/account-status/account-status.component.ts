import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { IconComponent } from '../../../../shared/components/icon/icon.component';
import { AccountStore } from '../../state/account.store';
import { ACCOUNT_STEPS } from './account-status.constants';

/**
 * The Account page's Account Status stepper: Submitted to Renew. The steps up to and including the
 * account's `stage` are completed; the step after it is the next one and carries
 * `aria-current="step"` (DEC-23).
 */
@Component({
  selector: 'app-account-status',
  imports: [IconComponent, TranslatePipe],
  templateUrl: './account-status.component.html',
  host: { class: 'block xl:mr-[10px]' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountStatus {
  private readonly store = inject(AccountStore);

  /** The steps with whether each is completed and whether it is the next one. */
  protected readonly steps = computed(() => {
    const completed =
      ACCOUNT_STEPS.findIndex(({ stage }) => stage === this.store.account().stage) + 1;
    return ACCOUNT_STEPS.map((step, index) => ({
      ...step,
      done: index < completed,
      next: index === completed,
    }));
  });
}
