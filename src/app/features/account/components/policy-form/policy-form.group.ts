import type { AsyncValidatorFn, ValidatorFn } from '@angular/forms';

import type { Policy } from '../../../../api/generated';
import type {
  PolicyFormGroup,
  PolicyFormRawValue,
  PolicyFormValue,
} from '../../models/policy-form.model';

/** Fails with `dateRange` when both dates are set and the expiration is not after the effective. */
export const dateRangeValidator: ValidatorFn = () => {
  throw new Error('not implemented');
};

/** The policy form's controls with the sync rules of AC-POL-04; `policyNumberUnique` is AC-POL-05's. */
export function createPolicyFormGroup(_policyNumberUnique: AsyncValidatorFn): PolicyFormGroup {
  throw new Error('not implemented');
}

/** What the form shows for `policy`, or an empty form (Active, no line yet) for `null`. */
export function policyToFormValue(_policy: Policy | null): PolicyFormRawValue {
  throw new Error('not implemented');
}

/** The value the form emits: empty dates become `null`, an empty optional amount becomes 0. */
export function formValueToPolicy(_raw: PolicyFormRawValue): PolicyFormValue {
  throw new Error('not implemented');
}
