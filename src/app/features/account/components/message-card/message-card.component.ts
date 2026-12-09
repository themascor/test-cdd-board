import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { Message } from '../../../../api/generated';

/**
 * One message of the Communication section (AC-ACCT-15): its status tag, subject, sender and
 * date, body, an attachments chip that toggles the file names (AC-ACCT-17), and a Reply button.
 */
@Component({
  selector: 'app-message-card',
  template: '',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MessageCard {
  /** The message the card shows. */
  readonly message = input.required<Message>();
}
