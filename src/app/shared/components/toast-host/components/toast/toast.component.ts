import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import type { Toast, ToastKind } from '../../../../../core/toast/models/toast.model';

/** One toast: a coloured dot, the translated message and a close button. */
@Component({
  selector: 'app-toast',
  imports: [TranslatePipe],
  templateUrl: './toast.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'pointer-events-auto mb-3 flex items-start gap-3 rounded-toolbar border border-border bg-surface-raised p-4 text-sm text-text shadow-lg',
    // An error interrupts; info and success wait for the polite region around them (AC-A11Y-08).
    '[attr.role]': "toast().kind === 'error' ? 'alert' : null",
  },
})
export class ToastComponent {
  readonly toast = input.required<Toast>();
  /** Emits when the person presses the close button. */
  readonly dismissed = output();

  /** The dot colour of each kind, from the tokens. */
  protected readonly accent: Readonly<Record<ToastKind, string>> = {
    info: 'bg-primary',
    success: 'bg-success',
    error: 'bg-danger',
  };
}
