/** The key of a policy form route's `data`: its value is the route's `PolicyDialogMode`. */
export const POLICY_DIALOG_DATA_KEY = 'policyDialog';

/** The DOM id of the dialog's title, which labels the dialog (AC-POL-02). */
export const POLICY_DIALOG_TITLE_ID = 'app-policy-dialog-title';

/** The translation keys of the dialog's title: a new policy, or one being edited (AC-POL-02). */
export const POLICY_DIALOG_TITLE_KEYS = {
  new: 'policy.dialog.newTitle',
  edit: 'policy.dialog.editTitle',
} as const;

/**
 * The CDK dialog's options (AD-15): labelled by its title, with the focus trapped inside and
 * restored on close; Escape and the backdrop go back to the Account page.
 */
export const POLICY_DIALOG_OPTIONS = {
  role: 'dialog',
  ariaModal: true,
  ariaLabelledBy: POLICY_DIALOG_TITLE_ID,
  autoFocus: 'first-tabbable',
  restoreFocus: true,
  hasBackdrop: true,
  // Escape and the backdrop go back through the router, which closes the dialog (see PolicyDialogRouting).
  disableClose: true,
  backdropClass: 'cdk-overlay-dark-backdrop',
} as const;
