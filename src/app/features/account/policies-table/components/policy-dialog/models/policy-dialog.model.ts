import type { Policy } from '@api/index';
import type { PolicySaveOutcome } from '@features/account/policies-table/models/policy-save.model';

import type { PolicyFormValue } from '../../policy-form/models/policy-form.model';

/** Which policy form route is active: a new policy, or one being edited. */
export type PolicyDialogMode = 'new' | 'edit';

/** The policy form route the router is at, and the account it sits under. */
export interface PolicyDialogTarget {
  readonly mode: PolicyDialogMode;
  /** The `:id` of the account. */
  readonly accountId: string;
  /** The `:policyId` of the policy to edit; `null` for a new one. */
  readonly policyId: string | null;
}

/** What the dialog's content receives when it is opened. */
export interface PolicyDialogData {
  /** The policy to edit; `null` for a new one. */
  readonly policy: Policy | null;
  /** Leaves the form route for the Account page, which closes the dialog. */
  readonly cancel: () => void;
  /** Saves the form's value as the policy, through the policies-table store (AC-POL-07). */
  readonly save: (value: PolicyFormValue) => Promise<PolicySaveOutcome>;
}
