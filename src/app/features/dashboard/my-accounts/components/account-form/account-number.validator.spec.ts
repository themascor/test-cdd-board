import { FormControl } from '@angular/forms';
import { Observable, Subject } from 'rxjs';

import type { UniqueCheck } from '@api/index';

import { accountNumberUniqueValidator } from './account-number.validator';
import type { AccountNumberCheck } from './models/account-form.model';

/** A fake check that records each call and answers when the test says so. */
function fakeCheck() {
  const calls: {
    accountNumber: string;
    excludeId: number | undefined;
    answer: Subject<UniqueCheck>;
    unsubscribed: boolean;
  }[] = [];
  const check: AccountNumberCheck = (accountNumber, excludeId): Observable<UniqueCheck> => {
    const call = {
      accountNumber,
      excludeId,
      answer: new Subject<UniqueCheck>(),
      unsubscribed: false,
    };
    calls.push(call);
    return new Observable<UniqueCheck>((subscriber) => {
      const inner = call.answer.subscribe(subscriber);
      return () => {
        call.unsubscribed = true;
        inner.unsubscribe();
      };
    });
  };
  return { check, calls };
}

/** Answers as an HTTP request does: one value, then complete. */
function reply(call: { answer: Subject<UniqueCheck> } | undefined, result: UniqueCheck): void {
  call?.answer.next(result);
  call?.answer.complete();
}

function controlWith(check: AccountNumberCheck, excludeId?: number, ownNumber?: string) {
  return new FormControl('', {
    nonNullable: true,
    asyncValidators: [
      accountNumberUniqueValidator(
        check,
        () => excludeId,
        () => ownNumber,
      ),
    ],
  });
}

describe('accountNumberUniqueValidator', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('AC-MANAGE-07 asks nothing until 300 ms after the last change', () => {
    const { check, calls } = fakeCheck();
    const control = controlWith(check);

    control.setValue('12345');
    vi.advanceTimersByTime(299);
    expect(calls).toHaveLength(0);

    vi.advanceTimersByTime(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.accountNumber).toBe('12345');
  });

  it('AC-MANAGE-07 is pending while the check runs, then valid when the number is free', () => {
    const { check, calls } = fakeCheck();
    const control = controlWith(check);

    control.setValue('12345');
    vi.advanceTimersByTime(300);
    expect(control.pending).toBe(true);

    reply(calls[0], { unique: true });

    expect(control.pending).toBe(false);
    expect(control.valid).toBe(true);
  });

  it('AC-MANAGE-07 fails with notUnique when the number is taken', () => {
    const { check, calls } = fakeCheck();
    const control = controlWith(check);

    control.setValue('12345');
    vi.advanceTimersByTime(300);
    reply(calls[0], { unique: false });

    expect(control.errors).toEqual({ notUnique: true });
  });

  it('AC-MANAGE-07 passes no excludeId when adding', () => {
    const { check, calls } = fakeCheck();
    const control = controlWith(check);

    control.setValue('12345');
    vi.advanceTimersByTime(300);

    expect(calls[0]?.excludeId).toBeUndefined();
  });

  it('AC-MANAGE-07 passes the account’s own id as excludeId when editing', () => {
    const { check, calls } = fakeCheck();
    const control = controlWith(check, 7, '11111');

    control.setValue('12345');
    vi.advanceTimersByTime(300);

    expect(calls[0]?.excludeId).toBe(7);
  });

  it('AC-MANAGE-07 does not check the number the edited account already has', () => {
    const { check, calls } = fakeCheck();
    const control = controlWith(check, 7, '11111');

    control.setValue('11111');
    vi.advanceTimersByTime(300);

    expect(calls).toHaveLength(0);
    expect(control.valid).toBe(true);
  });

  it('AC-MANAGE-07 cancels the previous check when the number changes again', () => {
    const { check, calls } = fakeCheck();
    const control = controlWith(check);

    control.setValue('12345');
    vi.advanceTimersByTime(300);
    control.setValue('12346');

    expect(calls[0]?.unsubscribed).toBe(true);
    vi.advanceTimersByTime(300);
    expect(calls).toHaveLength(2);
  });

  it('AC-MANAGE-07 cancels the pending wait when the number changes within 300 ms', () => {
    const { check, calls } = fakeCheck();
    const control = controlWith(check);

    control.setValue('12345');
    vi.advanceTimersByTime(200);
    control.setValue('12346');
    vi.advanceTimersByTime(200);
    expect(calls).toHaveLength(0);

    vi.advanceTimersByTime(100);
    expect(calls.map((call) => call.accountNumber)).toEqual(['12346']);
  });

  it('AC-MANAGE-07 leaves the number valid when the check fails', () => {
    const control = controlWith(() => {
      throw new Error('offline');
    });

    control.setValue('12345');
    expect(() => vi.advanceTimersByTime(300)).not.toThrow();

    expect(control.valid).toBe(true);
  });
});
