import { ChangeDetectionStrategy, Component, ViewEncapsulation, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

/**
 * The panel of a routed dialog (AD-21): the raised card with the dialog's title, its content
 * below. The title's `id` is what labels the dialog.
 */
@Component({
  selector: 'app-dialog-panel',
  imports: [TranslatePipe],
  templateUrl: './dialog-panel.component.html',
  styleUrl: './dialog-panel.component.css',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'contents' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DialogPanel {
  /** The DOM id of the title, which labels the dialog. */
  readonly titleId = input.required<string>();
  /** The translation key of the title. */
  readonly titleKey = input.required<string>();
}
