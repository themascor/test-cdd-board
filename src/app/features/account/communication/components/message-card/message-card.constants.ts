import type { Message } from '@api/index';

/** The card's look: a raised surface with a 2 px border that new cards colour. */
const CARD_CLASS =
  'min-w-0 border-2 bg-surface-raised p-[21px] text-text transition-colors duration-150 ease-soft';

/** A new message stands out: a `primary-strong` border that turns `primary` on hover or focus. */
export const NEW_CARD_CLASS = `${CARD_CLASS} rounded-button-large border-primary-strong hover:border-primary focus-within:border-primary`;

/** Any other message has an invisible border, so every card has the same inner spacing. */
export const OTHER_CARD_CLASS = `${CARD_CLASS} rounded-inner-card border-transparent`;

/** A new message shows up to four body lines (AC-ACCT-15). */
export const NEW_BODY_CLASS = 'line-clamp-4';

/** Any other message shows one body line, ended with an ellipsis (AC-ACCT-15). */
export const OTHER_BODY_CLASS = 'line-clamp-1';

/** The translation key of the tag a message with a status shows; a read message has none. */
export const TAG_KEYS: Readonly<Partial<Record<Message['status'], string>>> = {
  new: 'account.communication.tag.new',
  responded: 'account.communication.tag.responded',
};
