import { Injectable, computed, type Signal } from '@angular/core';

import type { Message } from '../../../api/generated';
import {
  EMPTY_QUERY,
  type MessageGrouping,
  type MessageGroup,
  type MessageStatusFilter,
  type MessagesQuery,
} from '../components/communication/models/messages.model';

/**
 * The state of the Account page's Communication section (AD-06): the account's messages for the
 * person's query. Provided by the Communication section.
 */
@Injectable()
export class MessagesStore {
  /** What the person asked of the list. */
  readonly query: Signal<MessagesQuery> = computed(() => EMPTY_QUERY);
  /** The messages, newest first. */
  readonly messages: Signal<readonly Message[]> = computed(() => {
    throw new Error('not implemented');
  });
  /** The messages in the groups the Group menu chose. */
  readonly groups: Signal<readonly MessageGroup[]> = computed(() => {
    throw new Error('not implemented');
  });
  /** The messages are loading. */
  readonly loading: Signal<boolean> = computed(() => {
    throw new Error('not implemented');
  });
  /** The first response, a failure included, has arrived. */
  readonly hasLoaded: Signal<boolean> = computed(() => {
    throw new Error('not implemented');
  });
  /** The messages failed to load. */
  readonly failed: Signal<boolean> = computed(() => {
    throw new Error('not implemented');
  });

  /** Searches the messages for a term. */
  setSearch(_term: string): void {
    throw new Error('not implemented');
  }

  /** Filters by status; `null` shows every status. */
  setStatus(_status: MessageStatusFilter | null): void {
    throw new Error('not implemented');
  }

  /** Groups the messages. */
  setGrouping(_grouping: MessageGrouping): void {
    throw new Error('not implemented');
  }

  /** Fetches the messages again, after a failure. */
  reload(): void {
    throw new Error('not implemented');
  }
}
