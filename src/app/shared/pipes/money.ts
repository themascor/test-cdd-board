import { Pipe, PipeTransform } from '@angular/core';

const wholeDollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});
const dollarsAndCents = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formats whole dollars with thousands separators, and cents only when not whole: `$64,829.83` (DEC-13). */
@Pipe({ name: 'money' })
export class Money implements PipeTransform {
  transform(value: number | null | undefined): string {
    if (value == null) {
      return '';
    }
    const cents = Math.round(value * 100);
    return cents % 100 === 0
      ? wholeDollars.format(cents / 100)
      : dollarsAndCents.format(cents / 100);
  }
}
