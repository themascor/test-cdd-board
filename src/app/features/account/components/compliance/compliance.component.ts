import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { IconComponent } from '../../../../shared/components/icon/icon.component';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import { AccountStore } from '../../state/account.store';
import { NOT_AVAILABLE_TOAST_KEY } from './compliance.constants';

/**
 * The Account page's Compliance & Documentation checklist, from the account's `compliance`: a
 * done item has a check in the success colour, the others a dashed circle. "See history" has no
 * screen to open, so it shows the info toast (DEC-05).
 */
@Component({
  selector: 'app-compliance',
  imports: [IconComponent, TranslatePipe],
  templateUrl: './compliance.component.html',
  host: { class: 'block xl:mx-[7px]' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Compliance {
  protected readonly store = inject(AccountStore);
  private readonly toasts = inject(ToastService);

  /** Tells the person that the history isn't available in this demo. */
  protected notAvailable(): void {
    this.toasts.show(NOT_AVAILABLE_TOAST_KEY, 'info');
  }
}
