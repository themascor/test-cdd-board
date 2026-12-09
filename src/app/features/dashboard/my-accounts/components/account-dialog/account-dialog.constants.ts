/** The key of an account form route's `data`: its value is `new` or `edit` (AC-MANAGE-02). */
export const ACCOUNT_DIALOG_DATA_KEY = 'accountDialog';

/** The DOM id of the dialog's title, which labels the dialog (AC-MANAGE-02). */
export const ACCOUNT_DIALOG_TITLE_ID = 'app-account-dialog-title';

/** The translation keys of the dialog's title: a new account, or one being edited (AC-MANAGE-02). */
export const ACCOUNT_DIALOG_TITLE_KEYS = {
  new: 'dashboard.myAccounts.accountDialog.newTitle',
  edit: 'dashboard.myAccounts.accountDialog.editTitle',
} as const;
