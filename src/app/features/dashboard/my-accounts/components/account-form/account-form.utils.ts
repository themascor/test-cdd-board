import {
  type AsyncValidatorFn,
  FormControl,
  FormGroup,
  type ValidationErrors,
  type ValidatorFn,
  Validators,
} from '@angular/forms';

import type { Account, Appetite } from '@api/index';
import type { SelectOption } from '@shared/components/select/models/select.model';

import {
  ACCOUNT_NUMBER_PATTERN,
  DEFAULT_ACCOUNT_STAGE,
  ISO_DATE_PATTERN,
  MAX_PREMIUM,
  MAX_TEXT_LENGTH,
  MAX_TRIAGE,
  MIN_NAME_LENGTH,
} from './account-form.constants';
import type {
  AccountFormGroup,
  AccountFormRawValue,
  AccountFormValue,
} from './models/account-form.model';

/** Fails with `required` for blank text, and with `minlength` or `maxlength` outside `min` to `max` once trimmed. */
export function trimmedLengthValidator(min: number, max: number): ValidatorFn {
  return (control): ValidationErrors | null => {
    const length = String(control.value ?? '').trim().length;
    if (length === 0) return { required: true };
    if (length < min) return { minlength: { requiredLength: min, actualLength: length } };
    if (length > max) return { maxlength: { requiredLength: max, actualLength: length } };
    return null;
  };
}

/** Fails with `required` for empty or blank text. */
export const notBlankValidator: ValidatorFn = (control) =>
  String(control.value ?? '').trim() === '' ? { required: true } : null;

/** Whether `value` is a number (an empty control holds `null`). */
function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** Fails with `wholeNumber` for a number that has a fraction. */
export const wholeNumberValidator: ValidatorFn = (control) => {
  const value: unknown = control.value;
  return isNumber(value) && !Number.isInteger(value) ? { wholeNumber: true } : null;
};

/** Fails with `oneDecimal` for a number with more than one decimal place. */
export const oneDecimalValidator: ValidatorFn = (control) => {
  const value: unknown = control.value;
  if (!isNumber(value)) return null;
  // Tolerates the float error of `33.3 * 10`.
  return Math.abs(value * 10 - Math.round(value * 10)) < 1e-9 ? null : { oneDecimal: true };
};

/** Today as `yyyy-MM-dd`, in local time. */
export function todayIso(): string {
  const now = new Date();
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${String(now.getFullYear())}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Whether `value` is `yyyy-MM-dd` and names a day of the calendar. */
function isRealDate(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) return false;
  const [year = 0, month = 0, day = 0] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

/** Fails with `invalidDate`, and with `pastDate` for a date before today while `isNew()`. An empty date is left to `required`. */
export function renewalDateValidator(isNew: () => boolean): ValidatorFn {
  return (control): ValidationErrors | null => {
    const value = String(control.value ?? '');
    if (value === '') return null;
    if (!isRealDate(value)) return { invalidDate: true };
    // Both are `yyyy-MM-dd`, which sorts the way the dates do.
    return isNew() && value < todayIso() ? { pastDate: true } : null;
  };
}

/**
 * The account form's controls with the sync rules of AC-MANAGE-05; `accountNumberUnique` is
 * AC-MANAGE-07's. `isNew` tells the renewal date whether the form adds an account.
 */
export function createAccountFormGroup(
  accountNumberUnique: AsyncValidatorFn,
  isNew: () => boolean,
): AccountFormGroup {
  // eslint-disable-next-line @typescript-eslint/unbound-method -- the validators never read `this`
  const { required, min, max, maxLength, pattern } = Validators;
  const money = (...extra: ValidatorFn[]) => [
    ...extra,
    wholeNumberValidator,
    min(0),
    max(MAX_PREMIUM),
  ];
  const text = (...validators: ValidatorFn[]) =>
    new FormControl('', { nonNullable: true, validators });
  const choice = <T extends string>(value: T | null = null) =>
    new FormControl<T | null>(value, [required]);
  return new FormGroup({
    name: text(trimmedLengthValidator(MIN_NAME_LENGTH, MAX_TEXT_LENGTH)),
    accountNumber: new FormControl('', {
      nonNullable: true,
      validators: [required, pattern(ACCOUNT_NUMBER_PATTERN)],
      asyncValidators: [accountNumberUnique],
    }),
    segment: choice(),
    line: choice(),
    broker: choice(),
    underwriter: choice(),
    status: choice(),
    appetite: choice<Appetite>(),
    winnability: choice(),
    stage: choice<string>(DEFAULT_ACCOUNT_STAGE),
    renewalDate: text(required, renewalDateValidator(isNew)),
    premium: new FormControl<number | null>(null, money(required)),
    ratedPremium: new FormControl<number | null>(null, money()),
    lossRatio: new FormControl<number | null>(null, [oneDecimalValidator, min(0), max(100)]),
    triage: new FormControl<number | null>(null, [
      required,
      wholeNumberValidator,
      min(0),
      max(MAX_TRIAGE),
    ]),
    addressLine1: text(notBlankValidator, maxLength(MAX_TEXT_LENGTH)),
    addressLine2: text(notBlankValidator, maxLength(MAX_TEXT_LENGTH)),
  });
}

/** What the form shows for `account`, or an empty form (stage Submitted) for `null`. */
export function accountToFormValue(account: Account | null): AccountFormRawValue {
  return {
    name: account?.name ?? '',
    accountNumber: account?.accountNumber ?? '',
    segment: account?.segment ?? null,
    line: account?.line ?? null,
    broker: account?.broker ?? null,
    underwriter: account?.underwriter ?? null,
    status: account?.status ?? null,
    appetite: account?.appetite ?? null,
    winnability: account?.winnability ?? null,
    stage: account?.stage ?? DEFAULT_ACCOUNT_STAGE,
    renewalDate: account?.renewalDate ?? '',
    premium: account?.premium ?? null,
    ratedPremium: account?.ratedPremium ?? null,
    lossRatio: account?.lossRatio ?? null,
    triage: account?.triage ?? null,
    addressLine1: account?.address.line1 ?? '',
    addressLine2: account?.address.line2 ?? '',
  };
}

/** The value the form emits: the name trimmed, and an empty rated premium or loss ratio as `null`. */
export function formValueToAccountInput(raw: AccountFormRawValue): AccountFormValue {
  return {
    name: raw.name.trim(),
    segment: raw.segment ?? '',
    status: raw.status ?? '',
    line: raw.line ?? '',
    broker: raw.broker ?? '',
    renewalDate: raw.renewalDate,
    premium: raw.premium ?? 0,
    ratedPremium: raw.ratedPremium,
    lossRatio: raw.lossRatio,
    // A valid form always has an appetite; `Medium` only satisfies the type.
    appetite: raw.appetite ?? 'Medium',
    triage: raw.triage ?? 0,
    winnability: raw.winnability ?? '',
    address: { line1: raw.addressLine1, line2: raw.addressLine2 },
    accountNumber: raw.accountNumber,
    underwriter: raw.underwriter ?? '',
    stage: raw.stage ?? '',
  };
}

/** A select option whose value is its own label. */
export function toOption(value: string): SelectOption<string> {
  return { value, label: value };
}
