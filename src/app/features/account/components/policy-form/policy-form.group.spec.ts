import { of } from 'rxjs';

import type { Policy } from '../../../../api/generated';
import { createPolicyFormGroup, formValueToPolicy, policyToFormValue } from './policy-form.group';

function validForm() {
  const group = createPolicyFormGroup(() => of(null));
  group.setValue({
    policyNo: 'PL-2025-0001',
    lob: 'Marine Cargo',
    status: 'Active',
    effective: '2026-06-30',
    expiration: '2027-06-30',
    premium: 625000,
    expiringPremium: 605000,
    expiringTech: 587500,
    renewalToTech: 610000,
    renewalTech: 620000,
    lossRatio: 22,
  });
  return group;
}

const policy: Policy = {
  id: 7,
  version: 3,
  accountId: 3,
  policyNo: '17030212',
  lob: 'Marine Cargo',
  status: 'Active',
  effective: '2026-06-30',
  expiration: '2027-06-30',
  premium: 625000,
  expiringPremium: 605000,
  expiringTech: 587500,
  renewalToTech: 610000,
  renewalTech: 620000,
  lossRatio: 22,
};

describe('createPolicyFormGroup', () => {
  it('AC-POL-04 is valid when every field is right', () => {
    expect(validForm().valid).toBe(true);
  });

  it('AC-POL-04 needs only the policy number, line, status and renewal premium', () => {
    const group = createPolicyFormGroup(() => of(null));
    const names = Object.keys(group.controls) as (keyof typeof group.controls)[];
    expect(names.filter((name) => group.controls[name].invalid)).toEqual([
      'policyNo',
      'lob',
      'status',
      'premium',
    ]);

    group.patchValue({ policyNo: 'ABCD', lob: 'Property', status: 'Pending', premium: 0 });

    expect(group.valid).toBe(true);
  });

  it('AC-POL-04 runs the policy number rules', () => {
    const group = validForm();

    group.controls.policyNo.setValue('abc');

    expect(group.controls.policyNo.errors).toHaveProperty('pattern');
  });

  it('AC-POL-04 runs the async policy number rule after the sync rules pass', () => {
    const asyncRule = vi.fn(() => of({ notUnique: true }));
    const group = createPolicyFormGroup(asyncRule);

    group.controls.policyNo.setValue('abc');
    expect(asyncRule).not.toHaveBeenCalled();

    group.controls.policyNo.setValue('ABCD');
    expect(group.controls.policyNo.errors).toEqual({ notUnique: true });
  });

  it('AC-POL-04 accepts only Active or Pending as the status', () => {
    const group = validForm();

    group.controls.status.setValue('Closed');
    expect(group.controls.status.invalid).toBe(true);

    group.controls.status.setValue('Pending');
    expect(group.controls.status.valid).toBe(true);

    group.controls.status.setValue(null);
    expect(group.controls.status.errors).toHaveProperty('required');
  });

  it('AC-POL-04 needs a renewal premium of 0 or more', () => {
    const group = validForm();

    group.controls.premium.setValue(null);
    expect(group.controls.premium.errors).toHaveProperty('required');

    group.controls.premium.setValue(-1);
    expect(group.controls.premium.errors).toHaveProperty('min');

    group.controls.premium.setValue(0);
    expect(group.controls.premium.valid).toBe(true);
  });

  it.each(['expiringPremium', 'expiringTech', 'renewalToTech', 'renewalTech'] as const)(
    'AC-POL-04 lets %s stay empty and rejects a negative amount',
    (name) => {
      const group = validForm();

      group.controls[name].setValue(null);
      expect(group.controls[name].valid).toBe(true);

      group.controls[name].setValue(-0.01);
      expect(group.controls[name].errors).toHaveProperty('min');

      group.controls[name].setValue(0);
      expect(group.controls[name].valid).toBe(true);
    },
  );

  it('AC-POL-04 keeps the loss ratio between 0 and 100, or empty', () => {
    const group = validForm();
    const { lossRatio } = group.controls;

    lossRatio.setValue(null);
    expect(lossRatio.valid).toBe(true);
    lossRatio.setValue(0);
    expect(lossRatio.valid).toBe(true);
    lossRatio.setValue(100);
    expect(lossRatio.valid).toBe(true);
    lossRatio.setValue(-1);
    expect(lossRatio.errors).toHaveProperty('min');
    lossRatio.setValue(100.5);
    expect(lossRatio.errors).toHaveProperty('max');
  });

  it('AC-POL-04 lets either date, or both, stay empty', () => {
    const group = validForm();

    group.patchValue({ effective: '', expiration: '' });
    expect(group.valid).toBe(true);
    group.patchValue({ effective: '2026-06-30' });
    expect(group.valid).toBe(true);
    group.patchValue({ effective: '', expiration: '2027-06-30' });
    expect(group.valid).toBe(true);
  });

  it('AC-POL-04 needs the expiration after the effective date', () => {
    const group = validForm();

    group.patchValue({ expiration: '2026-06-29' });
    expect(group.errors).toEqual({ dateRange: true });

    group.patchValue({ expiration: '2026-06-30' });
    expect(group.errors).toEqual({ dateRange: true });

    group.patchValue({ expiration: '2026-07-01' });
    expect(group.errors).toBeNull();
  });
});

describe('policyToFormValue', () => {
  it('AC-POL-04 shows an existing policy’s fields', () => {
    expect(policyToFormValue(policy)).toEqual({
      policyNo: '17030212',
      lob: 'Marine Cargo',
      status: 'Active',
      effective: '2026-06-30',
      expiration: '2027-06-30',
      premium: 625000,
      expiringPremium: 605000,
      expiringTech: 587500,
      renewalToTech: 610000,
      renewalTech: 620000,
      lossRatio: 22,
    });
  });

  it('AC-POL-04 shows empty dates and loss ratio of a policy that has none', () => {
    const value = policyToFormValue({
      ...policy,
      effective: null,
      expiration: null,
      lossRatio: null,
    });

    expect(value.effective).toBe('');
    expect(value.expiration).toBe('');
    expect(value.lossRatio).toBeNull();
  });

  it('AC-POL-04 starts a new policy empty and Active', () => {
    expect(policyToFormValue(null)).toEqual({
      policyNo: '',
      lob: null,
      status: 'Active',
      effective: '',
      expiration: '',
      premium: null,
      expiringPremium: null,
      expiringTech: null,
      renewalToTech: null,
      renewalTech: null,
      lossRatio: null,
    });
  });
});

describe('formValueToPolicy', () => {
  it('AC-POL-04 turns the form into the policy’s fields', () => {
    expect(formValueToPolicy(policyToFormValue(policy))).toEqual({
      policyNo: '17030212',
      lob: 'Marine Cargo',
      status: 'Active',
      effective: '2026-06-30',
      expiration: '2027-06-30',
      premium: 625000,
      expiringPremium: 605000,
      expiringTech: 587500,
      renewalToTech: 610000,
      renewalTech: 620000,
      lossRatio: 22,
    });
  });

  it('AC-POL-04 sends empty dates as null and empty optional amounts as 0', () => {
    const raw = {
      ...policyToFormValue(null),
      policyNo: 'ABCD',
      lob: 'Property',
      premium: 10,
    };

    expect(formValueToPolicy(raw)).toEqual({
      policyNo: 'ABCD',
      lob: 'Property',
      status: 'Active',
      effective: null,
      expiration: null,
      premium: 10,
      expiringPremium: 0,
      expiringTech: 0,
      renewalToTech: 0,
      renewalTech: 0,
      lossRatio: null,
    });
  });
});
