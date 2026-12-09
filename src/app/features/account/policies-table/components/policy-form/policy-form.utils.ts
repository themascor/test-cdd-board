import {
  type AsyncValidatorFn,
  FormControl,
  FormGroup,
  type ValidatorFn,
  Validators,
} from '@angular/forms';

import type { Policy } from '@api/index';
import type { SelectOption } from '@shared/components/select/models/select.model';

import {
  POLICY_STATUSES,
  type PolicyFormGroup,
  type PolicyFormRawValue,
  type PolicyFormValue,
} from './models/policy-form.model';
import { POLICY_NUMBER_VALIDATORS } from './policy-number.validator';

/** Fails with `dateRange` when both dates are set and the expiration is not after the effective. */
export const dateRangeValidator: ValidatorFn = (group) => {
  const effective: unknown = group.get('effective')?.value;
  const expiration: unknown = group.get('expiration')?.value;
  if (typeof effective !== 'string' || typeof expiration !== 'string') return null;
  if (!effective || !expiration) return null;
  // Both are `yyyy-MM-dd`, which sorts the way the dates do.
  return expiration > effective ? null : { dateRange: true };
};

/** The policy form's controls with the sync rules of AC-POL-04; `policyNumberUnique` is AC-POL-05's. */
export function createPolicyFormGroup(policyNumberUnique: AsyncValidatorFn): PolicyFormGroup {
  // eslint-disable-next-line @typescript-eslint/unbound-method -- the validators never read `this`
  const { required, min, max, pattern } = Validators;
  const amount = () => new FormControl<number | null>(null, [min(0)]);
  return new FormGroup(
    {
      policyNo: new FormControl('', {
        nonNullable: true,
        validators: [...POLICY_NUMBER_VALIDATORS],
        asyncValidators: [policyNumberUnique],
      }),
      lob: new FormControl<string | null>(null, [required]),
      status: new FormControl<string | null>('Active', [
        required,
        pattern(new RegExp(`^(${POLICY_STATUSES.join('|')})$`)),
      ]),
      effective: new FormControl('', { nonNullable: true }),
      expiration: new FormControl('', { nonNullable: true }),
      premium: new FormControl<number | null>(null, [required, min(0)]),
      expiringPremium: amount(),
      expiringTech: amount(),
      renewalToTech: amount(),
      renewalTech: amount(),
      lossRatio: new FormControl<number | null>(null, [min(0), max(100)]),
    },
    { validators: [dateRangeValidator] },
  );
}

/** What the form shows for `policy`, or an empty form (Active, no line yet) for `null`. */
export function policyToFormValue(policy: Policy | null): PolicyFormRawValue {
  const source: Partial<Policy> = policy ?? {};
  return { ...textValues(source), ...amountValues(source) };
}

/** The value the form emits: empty dates become `null`, an empty optional amount becomes 0. */
export function formValueToPolicy(raw: PolicyFormRawValue): PolicyFormValue {
  return {
    policyNo: raw.policyNo,
    lob: raw.lob ?? '',
    status: raw.status ?? '',
    effective: raw.effective || null,
    expiration: raw.expiration || null,
    premium: raw.premium ?? 0,
    expiringPremium: raw.expiringPremium ?? 0,
    expiringTech: raw.expiringTech ?? 0,
    renewalToTech: raw.renewalToTech ?? 0,
    renewalTech: raw.renewalTech ?? 0,
    lossRatio: raw.lossRatio,
  };
}

/** A select option whose value is its own label. */
export function toOption(value: string): SelectOption<string> {
  return { value, label: value };
}

function textValues(source: Partial<Policy>) {
  return {
    policyNo: source.policyNo ?? '',
    lob: source.lob ?? null,
    status: source.status ?? 'Active',
    effective: source.effective ?? '',
    expiration: source.expiration ?? '',
  };
}

function amountValues(source: Partial<Policy>) {
  return {
    premium: source.premium ?? null,
    expiringPremium: source.expiringPremium ?? null,
    expiringTech: source.expiringTech ?? null,
    renewalToTech: source.renewalToTech ?? null,
    renewalTech: source.renewalTech ?? null,
    lossRatio: source.lossRatio ?? null,
  };
}
