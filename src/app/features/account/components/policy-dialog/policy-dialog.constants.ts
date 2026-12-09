import type { DialogConfig } from '@angular/cdk/dialog';

/** The DOM id of the dialog's title, which labels the dialog (AC-POL-02). */
export const POLICY_DIALOG_TITLE_ID = 'app-policy-dialog-title';

/** The translation keys of the dialog's title: a new policy, or one being edited (AC-POL-02). */
export const POLICY_DIALOG_TITLE_KEYS = {
  new: 'policy.dialog.newTitle',
  edit: 'policy.dialog.editTitle',
} as const;

/**
 * How the CDK dialog behaves (AD-15): labelled by its title, with the focus trapped inside and
 * restored on close; Escape and the backdrop close it.
 */
export const POLICY_DIALOG_CONFIG: Pick<
  DialogConfig,
  | 'role'
  | 'ariaModal'
  | 'ariaLabelledBy'
  | 'autoFocus'
  | 'restoreFocus'
  | 'hasBackdrop'
  | 'disableClose'
  | 'backdropClass'
> = {
  role: 'dialog',
  ariaModal: true,
  ariaLabelledBy: POLICY_DIALOG_TITLE_ID,
  autoFocus: 'first-tabbable',
  restoreFocus: true,
  hasBackdrop: true,
  disableClose: false,
  backdropClass: 'cdk-overlay-dark-backdrop',
};
