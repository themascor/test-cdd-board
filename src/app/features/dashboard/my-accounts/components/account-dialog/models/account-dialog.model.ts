import type { Account } from '@api/index';

import type { AccountSaveOutcome } from '@features/dashboard/my-accounts/state/models/account-save.model';

import type { AccountFormValue } from '../../account-form/models/account-form.model';

/** What the account dialog's content receives when it is opened (AC-MANAGE-02). */
export interface AccountDialogData {
  /** The account to edit; `null` for a new one. */
  readonly account: Account | null;
  /** Leaves the account route for the Dashboard, which closes the dialog. */
  readonly cancel: () => void;
  /** Saves the form's value as the account, through the My accounts store (AC-MANAGE-09). */
  readonly save: (value: AccountFormValue) => Promise<AccountSaveOutcome>;
}
