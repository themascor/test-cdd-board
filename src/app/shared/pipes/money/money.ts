import { Pipe, PipeTransform } from '@angular/core';

import { DOLLARS_AND_CENTS, WHOLE_DOLLARS } from './money.constants';

/** Formats whole dollars with thousands separators, and cents only when not whole: `$64,829.83` (DEC-13). */
@Pipe({ name: 'money' })
export class Money implements PipeTransform {
  transform(value: number | null | undefined): string {
    if (value == null) {
      return '';
    }
    const cents = Math.round(value * 100);
    return cents % 100 === 0
      ? WHOLE_DOLLARS.format(cents / 100)
      : DOLLARS_AND_CENTS.format(cents / 100);
  }
}
