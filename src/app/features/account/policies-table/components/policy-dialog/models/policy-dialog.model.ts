import type { Policy } from '@api/index';
import type { PolicySaveOutcome } from '@features/account/policies-table/models/policy-save.model';

import type { PolicyFormValue } from '../../policy-form/models/policy-form.model';

/** What the dialog's content receives when it is opened. */
export interface PolicyDialogData {
  /** The policy to edit; `null` for a new one. */
  readonly policy: Policy | null;
  /** Leaves the form route for the Account page, which closes the dialog. */
  readonly cancel: () => void;
  /** Saves the form's value as the policy, through the policies-table store (AC-POL-07). */
  readonly save: (value: PolicyFormValue) => Promise<PolicySaveOutcome>;
}
