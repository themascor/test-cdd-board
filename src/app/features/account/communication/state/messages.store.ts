import { Injectable, computed, type Signal } from '@angular/core';

import type { Message, Reply } from '@api/index';

import type {
  MessageGroup,
  MessageGrouping,
  MessageStatusFilter,
  MessagesQuery,
} from '../models/messages.model';
import { MessageReplies } from './message-replies';
import { MessagesListLoader } from './messages-list-loader';
import { groupMessages } from './messages.store.utils';

/**
 * The state of the Account page's Communication section (AD-06): the account's messages for the
 * person's query, and the replies sent from the page. The two concerns live in their own files and
 * this store is their one public face: the query and its loading pipeline (`MessagesListLoader`),
 * and replying (`MessageReplies`). Provided by the Communication section.
 */
@Injectable()
export class MessagesStore {
  private readonly loader = new MessagesListLoader();
  private readonly replying = new MessageReplies();

  /** What the person asked of the list. */
  readonly query: Signal<MessagesQuery> = this.loader.query;
  /** The messages are loading. */
  readonly loading: Signal<boolean> = this.loader.loading;
  /** The first response, a failure included, has arrived. */
  readonly hasLoaded: Signal<boolean> = this.loader.hasLoaded;
  /** The messages failed to load. */
  readonly failed: Signal<boolean> = this.loader.failed;
  /** The replies sent from this page, by the id of the message they answer, oldest first (AC-ACCT-18). */
  readonly replies: Signal<ReadonlyMap<number, readonly Reply[]>> = this.replying.replies;
  /** The reply forms that are open, by the id of the message, with the text typed in each. */
  readonly composing: Signal<ReadonlyMap<number, string>> = this.replying.composing;
  /** The message whose Reply button takes the focus back, once its card shows it (AC-ACCT-18). */
  readonly focusRequest: Signal<number | null> = this.replying.focusRequest;
  /** The ids of the messages whose reply is being sent (AC-ACCT-18). */
  readonly sending: Signal<ReadonlySet<number>> = this.replying.sending;

  /** The messages, newest first. While a new query loads they are the previous query's. */
  readonly messages: Signal<readonly Message[]> = computed(() => {
    const changed = this.replying.changed();
    return this.loader.rows().map((message) => changed.get(message.id) ?? message);
  });

  /** The messages in the groups the Group menu chose: one headingless group, or one per status. */
  readonly groups: Signal<readonly MessageGroup[]> = computed(() =>
    groupMessages(this.messages(), this.query().grouping),
  );

  /** Searches the messages for a term. */
  setSearch(term: string): void {
    this.loader.setSearch(term);
  }

  /** Filters by status; `null` shows every status. */
  setStatus(status: MessageStatusFilter | null): void {
    this.loader.setStatus(status);
  }

  /** Groups the messages. */
  setGrouping(grouping: MessageGrouping): void {
    this.loader.setGrouping(grouping);
  }

  /** Fetches the messages again, after a failure. */
  reload(): void {
    this.loader.reload();
  }

  /** Opens a message's reply form, empty. */
  openReply(messageId: number): void {
    this.replying.openReply(messageId);
  }

  /** Keeps what has been typed in a message's open reply form. */
  setDraft(messageId: number, text: string): void {
    this.replying.setDraft(messageId, text);
  }

  /** Closes a message's reply form, discarding the draft, and asks for the focus on its Reply button. */
  closeReply(messageId: number): void {
    this.replying.closeReply(messageId);
  }

  /** The card has taken the focus back to the Reply button. */
  acknowledgeFocus(): void {
    this.replying.acknowledgeFocus();
  }

  /**
   * Replies to a message: the reply and the "Responded" status show at once, and a refusal puts
   * both back (AC-ACCT-18). Resolves `true` once both requests have succeeded, `false` otherwise.
   */
  reply(messageId: number, body: string): Promise<boolean> {
    return this.replying.reply(
      this.messages().find((message) => message.id === messageId),
      body,
    );
  }
}
