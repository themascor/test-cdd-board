import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { ToastService } from '../../../../shared/components/toast/toast.service';
import { NOT_AVAILABLE_TOAST_KEY, QUICK_ACTIONS } from './quick-actions.constants';

/** The Dashboard's Quick actions card: four buttons, none of which has a screen yet (DEC-05). */
@Component({
  selector: 'app-quick-actions',
  imports: [TranslatePipe],
  templateUrl: './quick-actions.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuickActions {
  private readonly toasts = inject(ToastService);

  protected readonly actions = QUICK_ACTIONS;

  /** Tells the person the action isn't built in this demo. */
  protected notAvailable(): void {
    this.toasts.show(NOT_AVAILABLE_TOAST_KEY, 'info');
  }
}
