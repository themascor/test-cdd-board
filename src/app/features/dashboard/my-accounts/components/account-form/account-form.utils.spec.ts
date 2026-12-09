import { FormControl } from '@angular/forms';
import { of } from 'rxjs';

import type { AccountFormControls } from './models/account-form.model';
import type { Account } from '@api/index';

import {
  accountToFormValue,
  createAccountFormGroup,
  formValueToAccountInput,
  notBlankValidator,
  oneDecimalValidator,
  renewalDateValidator,
  toOption,
  trimmedLengthValidator,
  wholeNumberValidator,
} from './account-form.utils';

const noAsyncRule = () => of(null);

function errorsOf(validator: ReturnType<typeof trimmedLengthValidator>, value: unknown) {
  return validator(new FormControl(value));
}

describe('trimmedLengthValidator', () => {
  const name = trimmedLengthValidator(2, 100);

  it('AC-MANAGE-05 accepts a name of 2 to 100 characters', () => {
    expect(errorsOf(name, 'AB')).toBeNull();
    expect(errorsOf(name, 'x'.repeat(100))).toBeNull();
  });

  it('AC-MANAGE-05 requires a name, and counts blanks as empty', () => {
    expect(errorsOf(name, '')).toEqual({ required: true });
    expect(errorsOf(name, '   ')).toEqual({ required: true });
  });

  it('AC-MANAGE-05 rejects a name shorter than 2 characters once trimmed', () => {
    expect(errorsOf(name, ' A ')).toMatchObject({ minlength: { requiredLength: 2 } });
  });

  it('AC-MANAGE-05 rejects a name longer than 100 characters once trimmed', () => {
    expect(errorsOf(name, 'x'.repeat(101))).toMatchObject({ maxlength: { requiredLength: 100 } });
    expect(errorsOf(name, `  ${'x'.repeat(100)}  `)).toBeNull();
  });
});

describe('notBlankValidator', () => {
  it('AC-MANAGE-05 requires an address line that is not only blanks', () => {
    expect(errorsOf(notBlankValidator, '')).toEqual({ required: true });
    expect(errorsOf(notBlankValidator, '  ')).toEqual({ required: true });
    expect(errorsOf(notBlankValidator, '1 Main St')).toBeNull();
  });
});

describe('wholeNumberValidator', () => {
  it('AC-MANAGE-05 accepts whole dollars and an empty value', () => {
    expect(errorsOf(wholeNumberValidator, 1500)).toBeNull();
    expect(errorsOf(wholeNumberValidator, 0)).toBeNull();
    expect(errorsOf(wholeNumberValidator, null)).toBeNull();
  });

  it('AC-MANAGE-05 rejects a number with a fraction', () => {
    expect(errorsOf(wholeNumberValidator, 1500.5)).toEqual({ wholeNumber: true });
  });
});

describe('oneDecimalValidator', () => {
  it.each([0, 12, 12.5, 99.9, 0.1, 33.3])('AC-MANAGE-05 accepts %s', (value) => {
    expect(errorsOf(oneDecimalValidator, value)).toBeNull();
  });

  it.each([12.34, 0.05, 99.99])('AC-MANAGE-05 rejects %s, which has two decimals', (value) => {
    expect(errorsOf(oneDecimalValidator, value)).toEqual({ oneDecimal: true });
  });

  it('AC-MANAGE-05 accepts an empty value, since the loss ratio is optional', () => {
    expect(errorsOf(oneDecimalValidator, null)).toBeNull();
  });
});

describe('renewalDateValidator', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 9, 15, 30));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('AC-MANAGE-05 accepts today and later dates on add', () => {
    const rule = renewalDateValidator(() => true);

    expect(errorsOf(rule, '2026-12-09')).toBeNull();
    expect(errorsOf(rule, '2027-01-01')).toBeNull();
  });

  it('AC-MANAGE-05 rejects a date before today on add', () => {
    const rule = renewalDateValidator(() => true);

    expect(errorsOf(rule, '2026-12-08')).toEqual({ pastDate: true });
  });

  it('AC-MANAGE-05 accepts a date before today on edit', () => {
    const rule = renewalDateValidator(() => false);

    expect(errorsOf(rule, '2026-01-15')).toBeNull();
  });

  it.each(['2026-02-30', '2026-13-01', 'tomorrow', '2026-1-5'])(
    'AC-MANAGE-05 rejects %s as not a valid date',
    (value) => {
      expect(
        errorsOf(
          renewalDateValidator(() => false),
          value,
        ),
      ).toEqual({ invalidDate: true });
    },
  );

  it('AC-MANAGE-05 leaves an empty date to the required rule', () => {
    expect(
      errorsOf(
        renewalDateValidator(() => true),
        '',
      ),
    ).toBeNull();
  });
});

describe('createAccountFormGroup', () => {
  function validGroup(isNew = true) {
    const form = createAccountFormGroup(noAsyncRule, () => isNew);
    form.setValue({
      name: 'Acme Corp',
      accountNumber: '12345',
      segment: 'Mid-Market',
      line: 'Property',
      broker: 'Marsh',
      underwriter: 'Dana Lee',
      status: 'Active',
      appetite: 'High',
      winnability: 'Strong',
      stage: 'Submitted',
      renewalDate: '2027-01-31',
      premium: 125000,
      ratedPremium: null,
      lossRatio: null,
      triage: 42,
      addressLine1: '1 Main St',
      addressLine2: 'Springfield',
    });
    return form;
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 9, 15, 30));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('AC-MANAGE-05 is valid with every required field filled and the optional ones empty', () => {
    expect(validGroup().valid).toBe(true);
  });

  it('AC-MANAGE-05 requires every field except rated premium and loss ratio', () => {
    const form = createAccountFormGroup(noAsyncRule, () => true);
    form.reset({ stage: null });

    const invalid = (Object.keys(form.controls) as (keyof AccountFormControls)[])
      .filter((id) => form.controls[id].invalid)
      .sort();

    expect(invalid).toEqual(
      [
        'name',
        'accountNumber',
        'segment',
        'line',
        'broker',
        'underwriter',
        'status',
        'appetite',
        'winnability',
        'stage',
        'renewalDate',
        'premium',
        'triage',
        'addressLine1',
        'addressLine2',
      ].sort(),
    );
  });

  it.each(['1234', '123456', 'abcde', '12 45'])(
    'AC-MANAGE-05 rejects %s as an account number',
    (value) => {
      const form = validGroup();
      form.controls.accountNumber.setValue(value);

      expect(form.controls.accountNumber.hasError('pattern')).toBe(true);
    },
  );

  it.each([
    [0, true],
    [10_000_000_000, true],
    [10_000_000_001, false],
    [-1, false],
    [10.5, false],
  ])('AC-MANAGE-05 premium %s is valid: %s', (value, valid) => {
    const form = validGroup();
    form.controls.premium.setValue(value);

    expect(form.controls.premium.valid).toBe(valid);
  });

  it.each([
    [null, true],
    [0, true],
    [10_000_000_000, true],
    [10_000_000_001, false],
    [2.5, false],
  ])('AC-MANAGE-05 rated premium %s is valid: %s', (value, valid) => {
    const form = validGroup();
    form.controls.ratedPremium.setValue(value);

    expect(form.controls.ratedPremium.valid).toBe(valid);
  });

  it.each([
    [null, true],
    [0, true],
    [100, true],
    [33.3, true],
    [100.1, false],
    [-0.1, false],
    [12.25, false],
  ])('AC-MANAGE-05 loss ratio %s is valid: %s', (value, valid) => {
    const form = validGroup();
    form.controls.lossRatio.setValue(value);

    expect(form.controls.lossRatio.valid).toBe(valid);
  });

  it.each([
    [0, true],
    [999, true],
    [1000, false],
    [-1, false],
    [4.5, false],
    [null, false],
  ])('AC-MANAGE-05 triage %s is valid: %s', (value, valid) => {
    const form = validGroup();
    form.controls.triage.setValue(value);

    expect(form.controls.triage.valid).toBe(valid);
  });

  it('AC-MANAGE-05 allows an address line of 100 characters and rejects 101', () => {
    const form = validGroup();

    form.controls.addressLine1.setValue('x'.repeat(100));
    expect(form.controls.addressLine1.valid).toBe(true);
    form.controls.addressLine2.setValue('x'.repeat(101));
    expect(form.controls.addressLine2.hasError('maxlength')).toBe(true);
  });

  it('AC-MANAGE-05 rejects a renewal date before today on add only', () => {
    const adding = validGroup(true);
    const editing = validGroup(false);

    adding.controls.renewalDate.setValue('2026-12-08');
    editing.controls.renewalDate.setValue('2026-12-08');

    expect(adding.controls.renewalDate.hasError('pastDate')).toBe(true);
    expect(editing.controls.renewalDate.valid).toBe(true);
  });
});

const EXISTING: Account = {
  id: 7,
  version: 3,
  name: 'Acme Corp',
  segment: 'Mid-Market',
  status: 'Under review',
  owner: 1,
  line: 'Property',
  broker: 'Marsh',
  renewalDate: '2027-01-31',
  premium: 125000,
  ratedPremium: 130000,
  lossRatio: 22.5,
  appetite: 'Cautious',
  triage: 42,
  winnability: 'Weak',
  address: { line1: '1 Main St', line2: 'Springfield' },
  accountNumber: '12345',
  underwriter: 'Dana Lee',
  logoUrl: null,
  stage: 'Quote',
  compliance: [],
  metrics: { lossRatioTarget: 0, premiumGrowthPct: 0, writtenPremium: 0, premiumTarget: 0 },
};

describe('accountToFormValue', () => {
  it('AC-MANAGE-06 starts a new account empty, at the Submitted stage', () => {
    expect(accountToFormValue(null)).toEqual({
      name: '',
      accountNumber: '',
      segment: null,
      line: null,
      broker: null,
      underwriter: null,
      status: null,
      appetite: null,
      winnability: null,
      stage: 'Submitted',
      renewalDate: '',
      premium: null,
      ratedPremium: null,
      lossRatio: null,
      triage: null,
      addressLine1: '',
      addressLine2: '',
    });
  });

  it('AC-MANAGE-06 fills every field from the account being edited', () => {
    expect(accountToFormValue(EXISTING)).toEqual({
      name: 'Acme Corp',
      accountNumber: '12345',
      segment: 'Mid-Market',
      line: 'Property',
      broker: 'Marsh',
      underwriter: 'Dana Lee',
      status: 'Under review',
      appetite: 'Cautious',
      winnability: 'Weak',
      stage: 'Quote',
      renewalDate: '2027-01-31',
      premium: 125000,
      ratedPremium: 130000,
      lossRatio: 22.5,
      triage: 42,
      addressLine1: '1 Main St',
      addressLine2: 'Springfield',
    });
  });

  it('AC-MANAGE-05 shows a missing rated premium and loss ratio as empty', () => {
    const value = accountToFormValue({ ...EXISTING, ratedPremium: null, lossRatio: null });

    expect(value.ratedPremium).toBeNull();
    expect(value.lossRatio).toBeNull();
  });
});

describe('formValueToAccountInput', () => {
  it('AC-MANAGE-05 shapes the form’s value as the fields a client sends, trimming the name', () => {
    const raw = { ...accountToFormValue(EXISTING), name: '  Acme Corp  ' };

    expect(formValueToAccountInput(raw)).toEqual({
      name: 'Acme Corp',
      segment: 'Mid-Market',
      status: 'Under review',
      line: 'Property',
      broker: 'Marsh',
      renewalDate: '2027-01-31',
      premium: 125000,
      ratedPremium: 130000,
      lossRatio: 22.5,
      appetite: 'Cautious',
      triage: 42,
      winnability: 'Weak',
      address: { line1: '1 Main St', line2: 'Springfield' },
      accountNumber: '12345',
      underwriter: 'Dana Lee',
      stage: 'Quote',
    });
  });

  it('AC-MANAGE-05 sends an empty rated premium and loss ratio as null', () => {
    const raw = { ...accountToFormValue(EXISTING), ratedPremium: null, lossRatio: null };

    expect(formValueToAccountInput(raw)).toMatchObject({ ratedPremium: null, lossRatio: null });
  });
});

describe('toOption', () => {
  it('AC-MANAGE-06 makes an option whose value is its label', () => {
    expect(toOption('Under review')).toEqual({ value: 'Under review', label: 'Under review' });
  });
});
