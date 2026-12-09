import type { AsyncValidatorFn } from '@angular/forms';
import { catchError, map, of, switchMap, timer } from 'rxjs';

import { ACCOUNT_NUMBER_DEBOUNCE_MS } from './account-form.constants';
import type { AccountNumberCheck } from './models/account-form.model';

/**
 * The async rule of the account number (AC-MANAGE-07): after `ACCOUNT_NUMBER_DEBOUNCE_MS` it asks
 * `check` whether the number is free, ignoring the account `excludeId()` returns. The number the
 * edited account already has, `ownNumber()`, is not checked. A newer value cancels the pending
 * wait or request, because Angular unsubscribes the previous run. A failed check leaves the
 * number valid, since saving reports a taken number again (409, AC-MANAGE-09).
 */
export function accountNumberUniqueValidator(
  check: AccountNumberCheck,
  excludeId: () => number | undefined,
  ownNumber: () => string | undefined = () => undefined,
): AsyncValidatorFn {
  return (control) => {
    const accountNumber = String(control.value ?? '');
    // The number the edited account already has is its own, so there is nothing to check.
    if (accountNumber === ownNumber()) return of(null);
    return timer(ACCOUNT_NUMBER_DEBOUNCE_MS).pipe(
      switchMap(() => check(accountNumber, excludeId())),
      map(({ unique }) => (unique ? null : { notUnique: true })),
      catchError(() => of(null)),
    );
  };
}
