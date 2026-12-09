/** The card's look: the design's 29 px rounded surface with a 2 px border that new cards colour. */
const CARD_CLASS = 'min-w-0 rounded-button-large border-2 bg-surface-raised p-[21px] text-text';

/** A new message stands out: a `primary-strong` border that turns `primary` on hover or focus. */
export const NEW_CARD_CLASS = `${CARD_CLASS} border-primary-strong hover:border-primary focus-within:border-primary`;

/** Any other message has an invisible border, so every card has the same inner spacing. */
export const OTHER_CARD_CLASS = `${CARD_CLASS} border-transparent`;

/** A new message shows up to four body lines (AC-ACCT-15). */
export const NEW_BODY_CLASS = 'line-clamp-4';

/** Any other message shows one body line, ended with an ellipsis (AC-ACCT-15). */
export const OTHER_BODY_CLASS = 'line-clamp-1';

/** The date format of "<sender> // <date>": month and day, as the design shows them. */
export const SENT_DATE_FORMAT = 'MMM d';
