import type { Account } from '@api/index';

import type { AccountFormValue } from '../../account-form/models/account-form.model';

/** What the account dialog's content receives when it is opened (AC-MANAGE-02). */
export interface AccountDialogData {
  /** The account to edit; `null` for a new one. */
  readonly account: Account | null;
  /** Leaves the account route for the Dashboard, which closes the dialog. */
  readonly cancel: () => void;
  /** Receives the form's value when Save is pressed on a valid form. */
  readonly save: (value: AccountFormValue) => void;
}
