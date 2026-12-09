import { FormControl } from '@angular/forms';
import { Subject } from 'rxjs';
import type { Observable } from 'rxjs';

import type { UniqueCheck } from '@api/index';

import type { PolicyNumberCheck } from './models/policy-form.model';
import {
  policyNumberUniqueValidator,
  POLICY_NUMBER_VALIDATORS as policyNumberValidators,
} from './policy-number.validator';

/** A fake check that records each call and answers when the test says so. */
function fakeCheck() {
  const calls: { policyNo: string; excludeId: number | undefined; answer: Subject<UniqueCheck> }[] =
    [];
  const check: PolicyNumberCheck = (policyNo, excludeId): Observable<UniqueCheck> => {
    const answer = new Subject<UniqueCheck>();
    calls.push({ policyNo, excludeId, answer });
    return answer;
  };
  return { check, calls };
}

/** Answers as an HTTP request does: one value, then complete. */
function reply(call: { answer: Subject<UniqueCheck> } | undefined, result: UniqueCheck): void {
  call?.answer.next(result);
  call?.answer.complete();
}

function controlWith(check: PolicyNumberCheck, excludeId?: number, ownNumber?: string) {
  return new FormControl('', {
    nonNullable: true,
    validators: [...policyNumberValidators],
    asyncValidators: [
      policyNumberUniqueValidator(
        check,
        () => excludeId,
        () => ownNumber,
      ),
    ],
  });
}

describe('policyNumberValidators', () => {
  const errorsFor = (value: string) => {
    const control = new FormControl(value, {
      nonNullable: true,
      validators: [...policyNumberValidators],
    });
    return control.errors;
  };

  it('AC-POL-04 requires a policy number', () => {
    expect(errorsFor('')).toHaveProperty('required');
  });

  it.each(['17030212', 'PL-2025-0001', 'ABCD', 'A'.repeat(20)])('AC-POL-04 accepts %s', (value) => {
    expect(errorsFor(value)).toBeNull();
  });

  it.each(['ABC', 'A'.repeat(21), 'pl-2025-0001', 'PL 2025', 'PL_2025', 'PL-2025\n'])(
    'AC-POL-04 rejects %j as not matching the pattern',
    (value) => {
      expect(errorsFor(value)).toHaveProperty('pattern');
    },
  );
});

describe('policyNumberUniqueValidator', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('AC-POL-05 asks nothing until 300 ms after the last change', () => {
    const { check, calls } = fakeCheck();
    const control = controlWith(check);

    control.setValue('PL-2025-0001');
    vi.advanceTimersByTime(299);
    expect(calls).toHaveLength(0);

    vi.advanceTimersByTime(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.policyNo).toBe('PL-2025-0001');
  });

  it('AC-POL-05 is pending while the check runs, then invalid when the number is taken', () => {
    const { check, calls } = fakeCheck();
    const control = controlWith(check);

    control.setValue('PL-2025-0001');
    expect(control.pending).toBe(true);
    vi.advanceTimersByTime(300);
    expect(control.pending).toBe(true);

    reply(calls[0], { unique: false });
    expect(control.pending).toBe(false);
    expect(control.errors).toEqual({ notUnique: true });
  });

  it('AC-POL-05 is valid when the number is free', () => {
    const { check, calls } = fakeCheck();
    const control = controlWith(check);

    control.setValue('PL-2025-0001');
    vi.advanceTimersByTime(300);
    reply(calls[0], { unique: true });

    expect(control.valid).toBe(true);
  });

  it('AC-POL-05 cancels the previous check when the value changes', () => {
    const { check, calls } = fakeCheck();
    const control = controlWith(check);

    control.setValue('PL-2025-0001');
    vi.advanceTimersByTime(300);
    expect(calls[0]?.answer.observed).toBe(true);

    control.setValue('PL-2025-0002');
    expect(calls[0]?.answer.observed).toBe(false);

    vi.advanceTimersByTime(300);
    expect(calls.map((call) => call.policyNo)).toEqual(['PL-2025-0001', 'PL-2025-0002']);
  });

  it('AC-POL-05 does not ask for a number typed and replaced within the debounce', () => {
    const { check, calls } = fakeCheck();
    const control = controlWith(check);

    control.setValue('PL-2025-0001');
    vi.advanceTimersByTime(200);
    control.setValue('PL-2025-0002');
    vi.advanceTimersByTime(300);

    expect(calls.map((call) => call.policyNo)).toEqual(['PL-2025-0002']);
  });

  it('AC-POL-05 excludes the policy being edited from the check', () => {
    const { check, calls } = fakeCheck();
    const control = controlWith(check, 7);

    control.setValue('PL-2025-0001');
    vi.advanceTimersByTime(300);

    expect(calls[0]?.excludeId).toBe(7);
  });

  it('AC-POL-05 asks nothing about the number the edited policy already has', () => {
    const { check, calls } = fakeCheck();
    const control = controlWith(check, 7, '17030212');

    control.setValue('17030212');

    expect(control.valid).toBe(true);
    vi.advanceTimersByTime(300);
    expect(calls).toHaveLength(0);

    control.setValue('17030213');
    vi.advanceTimersByTime(300);
    expect(calls.map((call) => call.policyNo)).toEqual(['17030213']);
  });

  it('AC-POL-05 leaves the number valid when the check fails', () => {
    const { check, calls } = fakeCheck();
    const control = controlWith(check);

    control.setValue('PL-2025-0001');
    vi.advanceTimersByTime(300);
    calls[0]?.answer.error(new Error('offline'));

    expect(control.valid).toBe(true);
  });
});
