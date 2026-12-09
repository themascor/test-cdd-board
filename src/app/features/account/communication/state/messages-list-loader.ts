import { computed, inject, signal, type Signal } from '@angular/core';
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

import { MessagesService, type Message } from '@api/index';

import { AccountStore } from '../../state/account.store';
import {
  EMPTY_QUERY,
  type MessageGrouping,
  type MessageStatusFilter,
  type MessagesProgress,
  type MessagesQuery,
} from '../models/messages.model';
import { INITIAL_STATE, SORT_FIELD } from './messages.store.constants';
import { nextListState } from './messages.store.utils';

/**
 * The query and the loading pipeline of the Communication section: the account's messages for the
 * person's query. Search and the status filter go to the Mock API as `q` and `status` through one
 * `switchMap`, so a new query cancels the request in flight and only the latest response is
 * rendered. Grouping reorganises the loaded messages and asks for nothing.
 *
 * Built by its store in a field initialiser: it calls `inject()`, so it needs that injection context.
 */
export class MessagesListLoader {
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
      scan(nextListState, INITIAL_STATE),
    ),
    { initialValue: INITIAL_STATE },
  );

  /** What the person asked of the list. */
  readonly query: Signal<MessagesQuery> = this.queryState.asReadonly();

  /** The messages as the server sent them, newest first. While a query loads they are the previous one's. */
  readonly rows: Signal<readonly Message[]> = computed(() => this.list().rows);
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

  /** Fetches the messages again, after a failure. */
  reload(): void {
    this.attempt.update((count) => count + 1);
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
