import { HttpContext } from '@angular/common/http';

import type { Message } from '@api/index';
import { SKIP_ERROR_TOAST } from '@core/http/error-toast/error-toast.tokens';

import type {
  MessageGroup,
  MessageGrouping,
  MessagesListState,
  MessagesProgress,
} from '../models/messages.model';
import { STATUS_ORDER } from './messages.store.constants';

/** A request context that keeps the central error toast away: the store shows its own. */
export function skipErrorToast(): HttpContext {
  return new HttpContext().set(SKIP_ERROR_TOAST, true);
}

/**
 * Where the pipeline stands once `progress` arrives: it keeps the previous query's messages while
 * the next one loads, and a failure empties them.
 */
export function nextListState(
  previous: MessagesListState,
  progress: MessagesProgress,
): MessagesListState {
  return {
    progress: progress.kind,
    loaded: previous.loaded || progress.kind !== 'loading',
    rows: rowsAfter(previous, progress),
  };
}

/** The messages in the groups the Group menu chose: one headingless group, or one per status. */
export function groupMessages(
  messages: readonly Message[],
  grouping: MessageGrouping,
): readonly MessageGroup[] {
  if (grouping === 'none') {
    return [{ id: 'all', status: null, headingKey: null, messages }];
  }
  return STATUS_ORDER.map((status) => ({
    id: status,
    status,
    headingKey: `account.communication.groups.${status}`,
    messages: messages.filter((message) => message.status === status),
  })).filter((group) => group.messages.length > 0);
}

function rowsAfter(previous: MessagesListState, progress: MessagesProgress): readonly Message[] {
  if (progress.kind === 'loaded') return progress.messages;
  return progress.kind === 'failed' ? [] : previous.rows;
}
