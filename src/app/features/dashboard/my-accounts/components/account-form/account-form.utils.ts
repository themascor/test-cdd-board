import type { AsyncValidatorFn, ValidatorFn } from '@angular/forms';

import type { AccountFormGroup } from './models/account-form.model';

/** Fails with `required` for blank text, and with `minlength` or `maxlength` outside `min` to `max` once trimmed. */
export function trimmedLengthValidator(_min: number, _max: number): ValidatorFn {
  throw new Error('not implemented');
}

/** Fails with `required` for empty or blank text. */
export const notBlankValidator: ValidatorFn = () => {
  throw new Error('not implemented');
};

/** Fails with `wholeNumber` for a number that has a fraction. */
export const wholeNumberValidator: ValidatorFn = () => {
  throw new Error('not implemented');
};

/** Fails with `oneDecimal` for a number with more than one decimal place. */
export const oneDecimalValidator: ValidatorFn = () => {
  throw new Error('not implemented');
};

/** Today as `yyyy-MM-dd`, in local time. */
export function todayIso(): string {
  throw new Error('not implemented');
}

/** Fails with `invalidDate`, and with `pastDate` for a date before today while `isNew()`. */
export function renewalDateValidator(_isNew: () => boolean): ValidatorFn {
  throw new Error('not implemented');
}

/** The account form's controls with the sync rules of AC-MANAGE-05. */
export function createAccountFormGroup(
  _accountNumberUnique: AsyncValidatorFn,
  _isNew: () => boolean,
): AccountFormGroup {
  throw new Error('not implemented');
}
