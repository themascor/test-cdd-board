import { Injectable, computed, inject, signal, type Signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  catchError,
  distinctUntilChanged,
  map,
  of,
  scan,
  startWith,
  switchMap,
  type Observable,
} from 'rxjs';

import {
  MessagesService,
  type Message,
  type MessageStatus,
  type Reply,
} from '../../../api/generated';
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

  /** The messages, newest first. While a new query loads they are the previous query's. */
  readonly messages: Signal<readonly Message[]> = computed(() => this.list().rows);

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
  readonly replies: Signal<ReadonlyMap<number, readonly Reply[]>> = signal(
    new Map<number, readonly Reply[]>(),
  ).asReadonly();

  /** The ids of the messages whose reply is being sent (AC-ACCT-18). */
  readonly sending: Signal<ReadonlySet<number>> = signal(new Set<number>()).asReadonly();

  /**
   * Replies to a message (AC-ACCT-18). The reply and the "Responded" status show at once; the
   * reply is posted, then the message is patched with the version it was read at. When either
   * request fails, both are put back and one error toast is shown. Resolves `true` once both
   * have succeeded and `false` otherwise.
   */
  reply(_messageId: number, _body: string): Promise<boolean> {
    throw new Error('not implemented');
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
