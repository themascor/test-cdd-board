import type { MessageStatus } from '@api/index';

import type { MessagesListState } from '../models/messages.model';

/** The field the messages are ordered by, newest first (AC-ACCT-15). */
export const SORT_FIELD = 'sentAt';

/** The order of the groups when the messages are grouped by status. */
export const STATUS_ORDER: readonly MessageStatus[] = ['new', 'responded', 'read'];

/** The translation key of the toast shown when a reply fails and everything is put back. */
export const REPLY_FAILED_TOAST_KEY = 'account.communication.replyFailed';

/** The translation key of the success toast that announces a sent reply (AC-A11Y-08). */
export const REPLY_SENT_TOAST_KEY = 'account.communication.replySent';

export const INITIAL_STATE: MessagesListState = { progress: 'loading', rows: [], loaded: false };
