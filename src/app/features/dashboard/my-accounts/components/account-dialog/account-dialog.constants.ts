/** The key of an account form route's `data`: its value is `new` or `edit` (AC-MANAGE-02). */
export const ACCOUNT_DIALOG_DATA_KEY = 'accountDialog';

/** The DOM id of the dialog's title, which labels the dialog (AC-MANAGE-02). */
export const ACCOUNT_DIALOG_TITLE_ID = 'app-account-dialog-title';

/** The translation keys of the dialog's title: a new account, or one being edited (AC-MANAGE-02). */
export const ACCOUNT_DIALOG_TITLE_KEYS = {
  new: 'dashboard.myAccounts.accountDialog.newTitle',
  edit: 'dashboard.myAccounts.accountDialog.editTitle',
} as const;

/** The Dashboard's address, which the dialog's routes sit under and go back to. */
export const DASHBOARD_URL = '/dashboard';

/** The HTTP statuses a failed account load is told apart by. */
export const HTTP_NOT_FOUND = 404;
export const HTTP_NO_ANSWER = 0;

/** The translation keys of the toasts of a failed account load (AC-MANAGE-04, DEC-43). */
export const ACCOUNT_LOAD_ERROR_KEYS = {
  notFound: 'dashboard.myAccounts.accountDialog.notFound',
  network: 'errors.network',
  server: 'errors.server',
} as const;

/** The translation key of the toast a viewer sees (AC-MANAGE-03). */
export const UNDERWRITERS_ONLY_KEY = 'dashboard.myAccounts.accountDialog.underwritersOnly';

/** The translation keys of the messages a failed save leaves in the dialog (AC-MANAGE-09). */
export const SAVE_ERROR_KEYS = {
  changedElsewhere: 'dashboard.myAccounts.accountForm.saveErrors.changedElsewhere',
  invalid: 'dashboard.myAccounts.accountForm.saveErrors.invalid',
  failed: 'dashboard.myAccounts.accountForm.saveErrors.failed',
} as const;
