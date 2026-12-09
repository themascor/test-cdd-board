import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/**
 * The inline reply form under a message (AC-ACCT-18): a Reactive Form with the reply's text.
 * `sent` fires once the messages store has sent the reply; `cancelled` fires on Cancel.
 */
@Component({
  selector: 'app-reply-form',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReplyForm {
  /** The id of the message being answered. */
  readonly messageId = input.required<number>();
  /** Emits once the reply has been sent. */
  readonly sent = output();
  /** Emits when Cancel is pressed. */
  readonly cancelled = output();
}
