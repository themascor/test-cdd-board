/** The key of a policy form route's `data`: its value is the route's `PolicyDialogMode`. */
export const POLICY_DIALOG_DATA_KEY = 'policyDialog';

/** The DOM id of the dialog's title, which labels the dialog (AC-POL-02). */
export const POLICY_DIALOG_TITLE_ID = 'app-policy-dialog-title';

/** The translation keys of the dialog's title: a new policy, or one being edited (AC-POL-02). */
export const POLICY_DIALOG_TITLE_KEYS = {
  new: 'policy.dialog.newTitle',
  edit: 'policy.dialog.editTitle',
} as const;
