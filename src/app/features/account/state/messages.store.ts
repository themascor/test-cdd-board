import { HttpContext } from '@angular/common/http';
import { DestroyRef, Injectable, computed, inject, signal, type Signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  catchError,
  distinctUntilChanged,
  map,
  of,
  scan,
  startWith,
  switchMap,
  take,
  tap,
  type Observable,
} from 'rxjs';

import {
  MessagesService,
  RepliesService,
  type Message,
  type MessageStatus,
  type Reply,
} from '../../../api/generated';
import { ReferenceDataService } from '../../../core/data/reference-data.service';
import { SKIP_ERROR_TOAST } from '../../../core/http/error-toast/error-toast.tokens';
import { RESOURCE_VERSION } from '../../../core/http/if-match/if-match.tokens';
import { ToastService } from '../../../shared/components/toast/toast.service';
import {
  EMPTY_QUERY,
  type MessageGroup,
  type MessageGrouping,
  type MessageStatusFilter,
  type MessagesListState,
  type MessagesProgress,
  type MessagesQuery,
} from '../models/messages.model';
import { AccountStore } from './account.store';

/** The field the messages are ordered by, newest first (AC-ACCT-15). */
const SORT_FIELD = 'sentAt';

/** The order of the groups when the messages are grouped by status. */
const STATUS_ORDER: readonly MessageStatus[] = ['new', 'responded', 'read'];

/** The translation key of the toast shown when a reply fails and everything is put back. */
const REPLY_FAILED_TOAST_KEY = 'account.communication.replyFailed';

const INITIAL_STATE: MessagesListState = { progress: 'loading', rows: [], loaded: false };

/**
 * The state of the Account page's Communication section (AD-06): the account's messages for the
 * person's query. Search and the status filter go to the Mock API as `q` and `status` through
 * one `switchMap` pipeline, so a new query cancels the request in flight and only the latest
 * response is rendered. Grouping reorganises the loaded messages and asks for nothing. Provided
 * by the Communication section.
 */
@Injectable()
export class MessagesStore {
  private readonly api = inject(MessagesService);
  private readonly repliesApi = inject(RepliesService);
  private readonly reference = inject(ReferenceDataService);
  private readonly toasts = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly account = inject(AccountStore).account;

  private readonly queryState = signal<MessagesQuery>(EMPTY_QUERY);
  /** Counts the retries, so that the same query can be asked again after a failure. */
  private readonly attempt = signal(0);

  private readonly list = toSignal(
    toObservable(
      computed(() => ({
        accountId: this.account().id,
        q: this.queryState().q,
        status: this.queryState().status,
        attempt: this.attempt(),
      })),
    ).pipe(
      // Grouping changes the query signal too, but it isn't a request: only these fields are.
      distinctUntilChanged(
        (a, b) =>
          a.accountId === b.accountId &&
          a.q === b.q &&
          a.status === b.status &&
          a.attempt === b.attempt,
      ),
      switchMap(({ accountId, q, status }) => this.fetch(accountId, q, status)),
      // Keeps the previous query's messages while the next one loads; a failure empties them.
      scan(
        (previous: MessagesListState, progress): MessagesListState => ({
          progress: progress.kind,
          loaded: previous.loaded || progress.kind !== 'loading',
          rows:
            progress.kind === 'loaded'
              ? progress.messages
              : progress.kind === 'failed'
                ? []
                : previous.rows,
        }),
        INITIAL_STATE,
      ),
    ),
    { initialValue: INITIAL_STATE },
  );

  /** What the person asked of the list. */
  readonly query: Signal<MessagesQuery> = this.queryState.asReadonly();

  /** Messages this page has changed (a reply marks one "responded"), over what the list loaded. */
  private readonly changed = signal<ReadonlyMap<number, Message>>(new Map());
  private readonly sentReplies = signal<ReadonlyMap<number, readonly Reply[]>>(new Map());
  private readonly sendingIds = signal<ReadonlySet<number>>(new Set());
  /** Ids of replies that are shown before the server has answered; they count down from -1. */
  private nextPendingReplyId = -1;

  /** The messages, newest first. While a new query loads they are the previous query's. */
  readonly messages: Signal<readonly Message[]> = computed(() => {
    const changed = this.changed();
    return this.list().rows.map((message) => changed.get(message.id) ?? message);
  });

  /** The messages in the groups the Group menu chose: one headingless group, or one per status. */
  readonly groups: Signal<readonly MessageGroup[]> = computed(() => {
    const messages = this.messages();
    if (this.queryState().grouping === 'none') {
      return [{ id: 'all', status: null, headingKey: null, messages }];
    }
    return STATUS_ORDER.map((status) => ({
      id: status,
      status,
      headingKey: `account.communication.groups.${status}`,
      messages: messages.filter((message) => message.status === status),
    })).filter((group) => group.messages.length > 0);
  });

  /** The messages are loading. */
  readonly loading: Signal<boolean> = computed(() => this.list().progress === 'loading');
  /** The first response, a failure included, has arrived. */
  readonly hasLoaded: Signal<boolean> = computed(() => this.list().loaded);
  /** The messages failed to load. */
  readonly failed: Signal<boolean> = computed(() => this.list().progress === 'failed');

  /** Searches the messages for a term. */
  setSearch(term: string): void {
    this.queryState.update((query) => (query.q === term ? query : { ...query, q: term }));
  }

  /** Filters by status; `null` shows every status. */
  setStatus(status: MessageStatusFilter | null): void {
    this.queryState.update((query) => (query.status === status ? query : { ...query, status }));
  }

  /** Groups the messages. */
  setGrouping(grouping: MessageGrouping): void {
    this.queryState.update((query) =>
      query.grouping === grouping ? query : { ...query, grouping },
    );
  }

  /** The replies sent from this page, by the id of the message they answer, oldest first (AC-ACCT-18). */
  readonly replies: Signal<ReadonlyMap<number, readonly Reply[]>> = this.sentReplies.asReadonly();

  /**
   * The reply forms that are open, by the id of the message, with the text typed in each. They live
   * here, not in the cards: a reply moves its message to another group, which makes a new card
   * (AC-ACCT-18).
   */
  readonly composing: Signal<ReadonlyMap<number, string>> = signal(
    new Map<number, string>(),
  ).asReadonly();

  /** The message whose Reply button takes the focus back, once its card shows it (AC-ACCT-18). */
  readonly focusRequest: Signal<number | null> = signal<number | null>(null).asReadonly();

  /** Opens a message's reply form, empty. */
  openReply(_messageId: number): void {
    throw new Error('not implemented');
  }

  /** Keeps what has been typed in a message's open reply form. */
  setDraft(_messageId: number, _text: string): void {
    throw new Error('not implemented');
  }

  /** Closes a message's reply form, discarding the draft, and asks for the focus on its Reply button. */
  closeReply(_messageId: number): void {
    throw new Error('not implemented');
  }

  /** The card has taken the focus back to the Reply button. */
  acknowledgeFocus(): void {
    throw new Error('not implemented');
  }

  /** The ids of the messages whose reply is being sent (AC-ACCT-18). */
  readonly sending: Signal<ReadonlySet<number>> = this.sendingIds.asReadonly();

  /**
   * Replies to a message (AC-ACCT-18). The reply and the "Responded" status show at once; the
   * reply is posted, then the message is patched with the version it was read at. When either
   * request fails, both are put back and one error toast is shown. Resolves `true` once both
   * have succeeded and `false` otherwise.
   */
  reply(messageId: number, body: string): Promise<boolean> {
    const before = this.messages().find((message) => message.id === messageId);
    if (!before || this.sendingIds().has(messageId)) {
      return Promise.resolve(false);
    }
    const text = body.trim();
    const sentAt = new Date().toISOString();
    const context = (): HttpContext => new HttpContext().set(SKIP_ERROR_TOAST, true);
    let shown: Reply | null = null;
    this.sendingIds.update((ids) => new Set(ids).add(messageId));

    return new Promise<boolean>((resolve) => {
      const end = (sent: boolean): void => {
        this.sendingIds.update((ids) => {
          const next = new Set(ids);
          next.delete(messageId);
          return next;
        });
        resolve(sent);
      };
      this.reference.session$
        .pipe(
          take(1),
          tap(({ name }) => {
            const pending: Reply = {
              id: this.nextPendingReplyId--,
              messageId,
              author: name,
              body: text,
              sentAt,
            };
            shown = pending;
            this.setReplies(messageId, (replies) => [...replies, pending]);
            this.changed.update((all) =>
              new Map(all).set(messageId, { ...before, status: 'responded' }),
            );
          }),
          switchMap(({ name }) =>
            this.repliesApi.createReply(messageId, { author: name, body: text, sentAt }, 'body', {
              context: context(),
            }),
          ),
          tap((saved) => {
            const pending = shown;
            shown = saved;
            this.setReplies(messageId, (replies) =>
              replies.map((reply) => (reply === pending ? saved : reply)),
            );
          }),
          switchMap(() =>
            this.api.patchMessage(messageId, { status: 'responded' }, 'body', {
              context: context().set(RESOURCE_VERSION, before.version),
            }),
          ),
          takeUntilDestroyed(this.destroyRef),
        )
        .subscribe({
          next: (saved) => {
            this.changed.update((all) => new Map(all).set(messageId, saved));
          },
          error: () => {
            const failed = shown;
            this.setReplies(messageId, (replies) => replies.filter((reply) => reply !== failed));
            this.changed.update((all) => new Map(all).set(messageId, before));
            this.toasts.show(REPLY_FAILED_TOAST_KEY, 'error');
            end(false);
          },
          complete: () => {
            end(true);
          },
        });
    });
  }

  private setReplies(
    messageId: number,
    change: (replies: readonly Reply[]) => readonly Reply[],
  ): void {
    this.sentReplies.update((all) => new Map(all).set(messageId, change(all.get(messageId) ?? [])));
  }

  /** Fetches the messages again, after a failure. */
  reload(): void {
    this.attempt.update((n) => n + 1);
  }

  private fetch(
    accountId: number,
    q: string,
    status: MessageStatusFilter | null,
  ): Observable<MessagesProgress> {
    return this.api
      .listMessages(accountId, q === '' ? undefined : q, status ?? undefined, SORT_FIELD, 'desc')
      .pipe(
        map((messages): MessagesProgress => ({ kind: 'loaded', messages })),
        catchError(() => of<MessagesProgress>({ kind: 'failed' })),
        // The section shows its loading state from the moment the query changes.
        startWith<MessagesProgress, [MessagesProgress]>({ kind: 'loading' }),
      );
  }
}
