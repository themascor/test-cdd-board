import { DestroyRef, inject, signal, type Signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { switchMap, take, tap, type Observable } from 'rxjs';

import { MessagesService, RepliesService, type Message, type Reply } from '@api/index';
import { ReferenceDataService } from '@core/data/reference-data.service';
import { RESOURCE_VERSION } from '@core/http/if-match/if-match.tokens';
import { ToastService } from '@shared/components/toast/toast.service';

import type { ReplyAttempt } from '../models/messages.model';
import { REPLY_FAILED_TOAST_KEY, REPLY_SENT_TOAST_KEY } from './messages.store.constants';
import { skipErrorToast } from './messages.store.utils';

/**
 * Replying to messages: the reply forms that are open with their drafts, the replies sent from
 * this page, and the messages a reply has marked "responded". A reply shows at once and is put
 * back when the server refuses it.
 *
 * Built by its store in a field initialiser: it calls `inject()`, so it needs that injection context.
 */
export class MessageReplies {
  private readonly api = inject(MessagesService);
  private readonly repliesApi = inject(RepliesService);
  private readonly reference = inject(ReferenceDataService);
  private readonly toasts = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly changedMessages = signal<ReadonlyMap<number, Message>>(new Map());
  private readonly sentReplies = signal<ReadonlyMap<number, readonly Reply[]>>(new Map());
  private readonly drafts = signal<ReadonlyMap<number, string>>(new Map());
  private readonly focusFor = signal<number | null>(null);
  private readonly sendingIds = signal<ReadonlySet<number>>(new Set());
  /** Ids of replies that are shown before the server has answered; they count down from -1. */
  private nextPendingReplyId = -1;

  /** Messages this page has changed (a reply marks one "responded"), over what the list loaded. */
  readonly changed: Signal<ReadonlyMap<number, Message>> = this.changedMessages.asReadonly();
  /** The replies sent from this page, by the id of the message they answer, oldest first. */
  readonly replies: Signal<ReadonlyMap<number, readonly Reply[]>> = this.sentReplies.asReadonly();
  /**
   * The reply forms that are open, by the id of the message, with the text typed in each. They live
   * here, not in the cards: a reply moves its message to another group, which makes a new card.
   */
  readonly composing: Signal<ReadonlyMap<number, string>> = this.drafts.asReadonly();
  /** The message whose Reply button takes the focus back, once its card shows it. */
  readonly focusRequest: Signal<number | null> = this.focusFor.asReadonly();
  /** The ids of the messages whose reply is being sent. */
  readonly sending: Signal<ReadonlySet<number>> = this.sendingIds.asReadonly();

  /** Opens a message's reply form, empty. */
  openReply(messageId: number): void {
    this.drafts.update((drafts) =>
      drafts.has(messageId) ? drafts : new Map(drafts).set(messageId, ''),
    );
  }

  /** Keeps what has been typed in a message's open reply form. */
  setDraft(messageId: number, text: string): void {
    this.drafts.update((drafts) =>
      drafts.get(messageId) === text ? drafts : new Map(drafts).set(messageId, text),
    );
  }

  /** Closes a message's reply form, discarding the draft, and asks for the focus on its Reply button. */
  closeReply(messageId: number): void {
    this.dropDraft(messageId);
    this.focusFor.set(messageId);
  }

  /** The card has taken the focus back to the Reply button. */
  acknowledgeFocus(): void {
    this.focusFor.set(null);
  }

  /**
   * Replies to `before`, the message as the page shows it. The reply and the
   * "Responded" status show at once; the reply is posted, then the message is patched with the
   * version it was read at. When either request fails, both are put back and one error toast is
   * shown, and the form keeps its draft. Once both have succeeded the form closes and a success
   * toast announces it. Resolves `true` then and `false` otherwise, as it does for a message that
   * isn't there or already has a reply in flight.
   */
  reply(before: Message | undefined, body: string): Promise<boolean> {
    if (!before || this.sendingIds().has(before.id)) {
      return Promise.resolve(false);
    }
    const attempt: ReplyAttempt = {
      before,
      changedBefore: this.changedMessages().get(before.id),
      text: body.trim(),
      sentAt: new Date().toISOString(),
      shown: null,
      patched: false,
    };
    this.sendingIds.update((ids) => new Set(ids).add(before.id));
    return new Promise<boolean>((resolve) => {
      this.send(attempt, (sent) => {
        this.stopSending(before.id);
        resolve(sent);
      });
    });
  }

  private send(attempt: ReplyAttempt, end: (sent: boolean) => void): void {
    this.reference.session$
      .pipe(
        take(1),
        tap(({ name }) => {
          this.showPending(attempt, name);
        }),
        switchMap(({ name }) => this.post(attempt, name)),
        tap((saved) => {
          this.showSaved(attempt, saved);
        }),
        switchMap(() => this.markResponded(attempt)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (saved) => {
          attempt.patched = true;
          this.changedMessages.update((all) => new Map(all).set(attempt.before.id, saved));
        },
        error: () => {
          this.putBack(attempt);
          this.toasts.show(REPLY_FAILED_TOAST_KEY, 'error');
          end(false);
        },
        complete: () => {
          // The stream also ends, without a patch, when the store is destroyed on the way.
          if (attempt.patched) this.finish(attempt.before.id);
          end(attempt.patched);
        },
      });
  }

  private showPending(attempt: ReplyAttempt, author: string): void {
    const { before, text, sentAt } = attempt;
    const pending: Reply = {
      id: this.nextPendingReplyId--,
      messageId: before.id,
      author,
      body: text,
      sentAt,
    };
    attempt.shown = pending;
    this.setReplies(before.id, (replies) => [...replies, pending]);
    this.changedMessages.update((all) =>
      new Map(all).set(before.id, { ...before, status: 'responded' }),
    );
  }

  private post(attempt: ReplyAttempt, author: string): Observable<Reply> {
    const { before, text, sentAt } = attempt;
    return this.repliesApi.createReply(before.id, { author, body: text, sentAt }, 'body', {
      context: skipErrorToast(),
    });
  }

  private showSaved(attempt: ReplyAttempt, saved: Reply): void {
    const pending = attempt.shown;
    attempt.shown = saved;
    this.setReplies(attempt.before.id, (replies) =>
      replies.map((reply) => (reply === pending ? saved : reply)),
    );
  }

  private markResponded({ before }: ReplyAttempt): Observable<Message> {
    return this.api.patchMessage(before.id, { status: 'responded' }, 'body', {
      context: skipErrorToast().set(RESOURCE_VERSION, before.version),
    });
  }

  /** Back to what the page knew before, so that newer data from the server can show. */
  private putBack({ before, changedBefore, shown }: ReplyAttempt): void {
    this.setReplies(before.id, (replies) => replies.filter((reply) => reply !== shown));
    this.changedMessages.update((all) => {
      const next = new Map(all);
      if (changedBefore) next.set(before.id, changedBefore);
      else next.delete(before.id);
      return next;
    });
  }

  private finish(messageId: number): void {
    this.dropDraft(messageId);
    this.focusFor.set(messageId);
    this.toasts.show(REPLY_SENT_TOAST_KEY, 'success');
  }

  private stopSending(messageId: number): void {
    this.sendingIds.update((ids) => {
      const next = new Set(ids);
      next.delete(messageId);
      return next;
    });
  }

  private dropDraft(messageId: number): void {
    this.drafts.update((drafts) => {
      const next = new Map(drafts);
      next.delete(messageId);
      return next;
    });
  }

  private setReplies(
    messageId: number,
    change: (replies: readonly Reply[]) => readonly Reply[],
  ): void {
    this.sentReplies.update((all) => new Map(all).set(messageId, change(all.get(messageId) ?? [])));
  }
}
