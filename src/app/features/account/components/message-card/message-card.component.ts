import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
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
 * (AC-ACCT-18). Whether the form is open, and its draft, are the messages store's, so that a
 * card made again when its message moves to another group still has them.
 */
@Component({
  selector: 'app-message-card',
  imports: [IconComponent, ReplyForm, ShortDate, TranslatePipe],
  templateUrl: './message-card.component.html',
  styleUrl: './message-card.component.css',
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
  /** What has been typed in this message's open reply form; `undefined` while the form is closed. */
  protected readonly draft = computed(() => this.store.composing().get(this.message().id));
  protected readonly replyOpen = computed(() => this.draft() !== undefined);
  protected readonly replyFormId = computed(() => `message-${String(this.message().id)}-reply`);
  protected readonly sending = computed(() => this.store.sending().has(this.message().id));

  constructor() {
    // Once a reply is sent or cancelled the focus goes back to Reply, in this card or in the one
    // that replaced it when the message moved to another group.
    afterRenderEffect(() => {
      if (this.store.focusRequest() === this.message().id) {
        this.replyButton().nativeElement.focus();
        this.store.acknowledgeFocus();
      }
    });
  }

  protected toggleAttachments(): void {
    this.attachmentsOpen.update((open) => !open);
  }

  protected toggleReply(): void {
    const id = this.message().id;
    if (this.replyOpen()) this.store.closeReply(id);
    else this.store.openReply(id);
  }

  protected cancelReply(): void {
    this.store.closeReply(this.message().id);
  }

  protected keepDraft(text: string): void {
    this.store.setDraft(this.message().id, text);
  }

  /** The store sends it, closes the form on success and keeps it open on failure. */
  protected sendReply(text: string): void {
    void this.store.reply(this.message().id, text);
  }
}
