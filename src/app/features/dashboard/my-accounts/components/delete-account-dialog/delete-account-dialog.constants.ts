/** The DOM ids of the dialog's title and description, which name and describe it (AC-MANAGE-12). */
export const DELETE_ACCOUNT_TITLE_ID = 'app-delete-account-title';
export const DELETE_ACCOUNT_DESCRIPTION_ID = 'app-delete-account-description';

/**
 * The CDK dialog's options (AD-15, AD-21): an alert dialog named by its title and described by
 * its warning, with the focus trapped inside, first on Cancel (the element marked `data-autofocus`), and
 * restored on close. Escape
 * closes it through the component, and the backdrop doesn't (DEC-49), so the CDK's own close
 * on both is off.
 */
export const DELETE_ACCOUNT_DIALOG_OPTIONS = {
  role: 'alertdialog',
  ariaModal: true,
  ariaLabelledBy: DELETE_ACCOUNT_TITLE_ID,
  ariaDescribedBy: DELETE_ACCOUNT_DESCRIPTION_ID,
  autoFocus: '[data-autofocus]',
  restoreFocus: true,
  hasBackdrop: true,
  disableClose: true,
  backdropClass: 'cdk-overlay-dark-backdrop',
} as const;
