import { type AsyncValidatorFn, type ValidatorFn, Validators } from '@angular/forms';
import { catchError, map, of, switchMap, timer } from 'rxjs';

import type { PolicyNumberCheck } from '../models/policy-form.model';

/** The wait after the last keystroke before the policy number is checked. */
export const POLICY_NUMBER_DEBOUNCE_MS = 300;

/** 4 to 20 capitals, digits or hyphens: the design's 8 digits and the seed's "PL-2025-0001". */
const POLICY_NUMBER_PATTERN = /^[A-Z0-9-]{4,20}$/;

/** The sync rules of the policy number: required, and 4 to 20 capitals, digits or hyphens. */
export const policyNumberValidators: readonly ValidatorFn[] = [
  // eslint-disable-next-line @typescript-eslint/unbound-method -- Validators.required never reads `this`
  Validators.required,
  Validators.pattern(POLICY_NUMBER_PATTERN),
];

/**
 * The async rule of the policy number (AC-POL-05): after `POLICY_NUMBER_DEBOUNCE_MS` it asks
 * `check` whether the number is free, ignoring the policy `excludeId()` returns. The number the
 * edited policy already has, `ownNumber()`, is not checked. A newer value
 * cancels the pending wait or request, because Angular unsubscribes the previous run. A failed
 * check leaves the number valid, since saving reports a taken number again.
 */
export function policyNumberUniqueValidator(
  check: PolicyNumberCheck,
  excludeId: () => number | undefined,
  ownNumber: () => string | undefined = () => undefined,
): AsyncValidatorFn {
  return (control) => {
    const policyNo = String(control.value ?? '');
    // The number the edited policy already has is its own, so there is nothing to check.
    if (policyNo === ownNumber()) return of(null);
    return timer(POLICY_NUMBER_DEBOUNCE_MS).pipe(
      switchMap(() => check(policyNo, excludeId())),
      map(({ unique }) => (unique ? null : { notUnique: true })),
      catchError(() => of(null)),
    );
  };
}
