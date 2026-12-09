/** The longest reply the form accepts. */
export const REPLY_MAX_LENGTH = 2000;

/** The translation key of each error a reply's text can show. */
export const REPLY_FIELD_MESSAGES = {
  required: 'account.communication.replyForm.errors.required',
  maxlength: 'account.communication.replyForm.errors.maxlength',
} as const;
