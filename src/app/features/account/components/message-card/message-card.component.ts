import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import type { Message } from '../../../../api/generated';
import { IconComponent } from '../../../../shared/components/icon/icon.component';
import { ShortDate } from '../../../../shared/pipes/short-date/short-date';
import { MessagesStore } from '../../state/messages.store';
import { ReplyForm } from '../reply-form/reply-form.component';
import {
  NEW_BODY_CLASS,
  NEW_CARD_CLASS,
  OTHER_BODY_CLASS,
  OTHER_CARD_CLASS,
  REPLY_SENT_KEY,
} from './message-card.constants';

/** The translation key of the tag a message with a status shows; a read message has none. */
const TAG_KEYS: Readonly<Partial<Record<Message['status'], string>>> = {
  new: 'account.communication.tag.new',
  responded: 'account.communication.tag.responded',
};

/**
 * One message of the Communication section (AC-ACCT-15): its status tag, subject, sender and
 * date, body, an attachments chip that toggles the file names (AC-ACCT-17), and a Reply button
 * that opens the reply form under the card, above which the replies sent so far are listed
 * (AC-ACCT-18). Provided with the messages store by the Communication section.
 */
@Component({
  selector: 'app-message-card',
  imports: [IconComponent, ReplyForm, ShortDate, TranslatePipe],
  templateUrl: './message-card.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MessageCard {
  /** The message the card shows. */
  readonly message = input.required<Message>();

  protected readonly newCardClass = NEW_CARD_CLASS;
  protected readonly otherCardClass = OTHER_CARD_CLASS;
  protected readonly newBodyClass = NEW_BODY_CLASS;
  protected readonly otherBodyClass = OTHER_BODY_CLASS;

  protected readonly isNew = computed(() => this.message().status === 'new');
  protected readonly tagKey = computed(() => TAG_KEYS[this.message().status]);
  protected readonly attachmentsId = computed(
    () => `message-${String(this.message().id)}-attachments`,
  );
  /** The attachments by file name, which is unique within a message, so the list can track an `id`. */
  protected readonly attachmentItems = computed(() =>
    this.message().attachments.map(({ name }) => ({ id: name, name })),
  );
  protected readonly attachmentsOpen = signal(false);

  private readonly store = inject(MessagesStore);
  private readonly replyButton = viewChild.required<ElementRef<HTMLButtonElement>>('replyButton');

  /** The replies sent to this message from this page, oldest first. */
  protected readonly replies = computed(() => this.store.replies().get(this.message().id) ?? []);
  protected readonly replyOpen = signal(false);
  protected readonly replyFormId = computed(() => `message-${String(this.message().id)}-reply`);
  /** The translation key of what a screen reader hears once a reply has gone through (AC-A11Y-08). */
  protected readonly announcementKey = signal<string | null>(null);

  protected toggleAttachments(): void {
    this.attachmentsOpen.update((open) => !open);
  }

  protected toggleReply(): void {
    this.announcementKey.set(null);
    this.replyOpen.update((open) => !open);
  }

  /** The form closes and the focus goes back to the button that opened it. */
  protected closeReply(sent: boolean): void {
    this.announcementKey.set(sent ? REPLY_SENT_KEY : null);
    this.replyOpen.set(false);
    this.replyButton().nativeElement.focus();
  }
}
