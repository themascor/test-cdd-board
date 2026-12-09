/** The longest reply the form accepts (AC-ACCT-18). */
export const REPLY_MAX_LENGTH = 2000;

/** The translation key of each error a reply's text can show (AC-UI-07). */
export const REPLY_FIELD_MESSAGES = {
  required: 'account.communication.replyForm.errors.required',
  maxlength: 'account.communication.replyForm.errors.maxlength',
} as const;
