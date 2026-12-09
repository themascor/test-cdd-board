/**
 * The CDK dialog's options for a routed dialog (AD-15, AD-21): a modal dialog with the focus
 * trapped inside, first on the first tabbable element, and restored on close. Escape and the
 * backdrop go back through the router, which closes the dialog, so the CDK's own close is off.
 */
export const ROUTED_DIALOG_OPTIONS = {
  role: 'dialog',
  ariaModal: true,
  autoFocus: 'first-tabbable',
  restoreFocus: true,
  hasBackdrop: true,
  disableClose: true,
  backdropClass: 'cdk-overlay-dark-backdrop',
} as const;
