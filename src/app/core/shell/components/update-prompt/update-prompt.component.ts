import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { TOAST_ACCENT, TOAST_BOX_CLASS } from '@shared/components/toast/toast.constants';

import { UpdatePrompt } from '@core/updates/update-prompt.service';

/**
 * The new-version prompt (DEC-70), shown where toasts appear and styled like one: a message, a
 * Reload button and a Dismiss button. It never dismisses itself. Its status region is in the page
 * before the prompt, so assistive technology announces the prompt when it appears.
 */
@Component({
  selector: 'app-update-prompt',
  imports: [TranslatePipe],
  templateUrl: './update-prompt.component.html',
  styleUrl: './update-prompt.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'status', class: 'block' },
})
export class UpdatePromptComponent {
  protected readonly prompt = inject(UpdatePrompt);
  protected readonly boxClass = TOAST_BOX_CLASS;
  protected readonly accent = TOAST_ACCENT.info;
}
