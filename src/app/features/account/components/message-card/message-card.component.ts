import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import type { Message } from '../../../../api/generated';
import { IconComponent } from '../../../../shared/components/icon/icon.component';
import {
  NEW_BODY_CLASS,
  NEW_CARD_CLASS,
  OTHER_BODY_CLASS,
  OTHER_CARD_CLASS,
  SENT_DATE_FORMAT,
} from './message-card.constants';

/** The translation key of the tag a message with a status shows; a read message has none. */
const TAG_KEYS: Readonly<Partial<Record<Message['status'], string>>> = {
  new: 'account.communication.tag.new',
  responded: 'account.communication.tag.responded',
};

/**
 * One message of the Communication section (AC-ACCT-15): its status tag, subject, sender and
 * date, body, an attachments chip that toggles the file names (AC-ACCT-17), and a Reply button.
 */
@Component({
  selector: 'app-message-card',
  imports: [DatePipe, IconComponent, TranslatePipe],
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
  protected readonly sentDateFormat = SENT_DATE_FORMAT;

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

  protected toggleAttachments(): void {
    this.attachmentsOpen.update((open) => !open);
  }
}
