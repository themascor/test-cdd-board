import type { AsyncValidatorFn, ValidatorFn } from '@angular/forms';

import type { PolicyNumberCheck } from '../models/policy-form.model';

/** The wait after the last keystroke before the policy number is checked. */
export const POLICY_NUMBER_DEBOUNCE_MS = 300;

/** The sync rules of the policy number: required, and 4 to 20 capitals, digits or hyphens. */
export const policyNumberValidators: readonly ValidatorFn[] = [];

/**
 * The async rule of the policy number (AC-POL-05): after `POLICY_NUMBER_DEBOUNCE_MS` it asks
 * `check` whether the number is free, ignoring the policy `excludeId()` returns. A newer value
 * cancels the pending wait or request. A failed check leaves the number valid, since saving
 * reports a taken number again.
 */
export function policyNumberUniqueValidator(
  _check: PolicyNumberCheck,
  _excludeId: () => number | undefined,
): AsyncValidatorFn {
  throw new Error('not implemented');
}
