import type { AsyncValidatorFn } from '@angular/forms';

import type { AccountNumberCheck } from './models/account-form.model';

/** The async rule of the account number (AC-MANAGE-07). */
export function accountNumberUniqueValidator(
  _check: AccountNumberCheck,
  _excludeId: () => number | undefined,
  _ownNumber?: () => string | undefined,
): AsyncValidatorFn {
  throw new Error('not implemented');
}
