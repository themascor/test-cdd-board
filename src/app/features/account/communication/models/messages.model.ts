import type { Message, MessageStatus, Reply } from '@api/index';

/** The statuses the Filter offers beside "All" (AC-ACCT-16). */
export const STATUS_FILTERS = ['new', 'responded'] as const;

/** A status the messages can be filtered by. */
export type MessageStatusFilter = (typeof STATUS_FILTERS)[number];

/** What the Group menu offers (AC-ACCT-16). */
export const GROUPINGS = ['none', 'status'] as const;

/** How the messages are grouped. */
export type MessageGrouping = (typeof GROUPINGS)[number];

/** What the person asked of the list: search term, status filter and grouping. */
export interface MessagesQuery {
  /** The trimmed search term; empty when there is none. */
  readonly q: string;
  /** `null` shows every status. */
  readonly status: MessageStatusFilter | null;
  readonly grouping: MessageGrouping;
}

/** The query before the person has asked for anything. */
export const EMPTY_QUERY: MessagesQuery = { q: '', status: null, grouping: 'none' };

/** Messages shown together: under a heading when grouped by status, headingless otherwise. */
export interface MessageGroup {
  /** The status the group's messages share, or `all` for the one group of an ungrouped list. */
  readonly id: string;
  /** The status the group's messages share; `null` for the one group of an ungrouped list. */
  readonly status: MessageStatus | null;
  /** The translation key of the group's heading; `null` for the headingless group. */
  readonly headingKey: string | null;
  readonly messages: readonly Message[];
}

/** One choice of the Filter's select: its value (`null` is "All") and the translation key of its label. */
export interface StatusChoice {
  readonly value: MessageStatusFilter | null;
  readonly labelKey: string;
}

/** Translated labels by their translation key. */
export type LabelsByKey = Readonly<Record<string, string>>;

/** What a request of the messages pipeline has reached. */
export type MessagesProgress =
  | { readonly kind: 'loading' }
  | { readonly kind: 'loaded'; readonly messages: readonly Message[] }
  | { readonly kind: 'failed' };

/** The pipeline's state: how far the latest request is, and the messages to show meanwhile. */
export interface MessagesListState {
  readonly progress: MessagesProgress['kind'];
  readonly rows: readonly Message[];
  /** A request has ended, in success or failure, since the store started. */
  readonly loaded: boolean;
}

/** One reply being sent, with what a failure has to put back. */
export interface ReplyAttempt {
  /** The message as the page showed it when Send was pressed. */
  readonly before: Message;
  /** What the page had changed on the message before this reply, if anything. */
  readonly changedBefore: Message | undefined;
  /** The trimmed text of the reply. */
  readonly text: string;
  /** When Send was pressed, as an ISO date. */
  readonly sentAt: string;
  /** The reply as the page shows it now: the pending one, then the saved one. */
  shown: Reply | null;
  /** The message has been marked responded, which is the end of a successful send. */
  patched: boolean;
}
