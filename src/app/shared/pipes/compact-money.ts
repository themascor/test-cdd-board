import { Pipe, PipeTransform } from '@angular/core';

const compactDollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
});

/** Formats dollars compactly, as the Dashboard shows money: `$2.3M`, `$875K` (DEC-13). */
@Pipe({ name: 'compactMoney' })
export class CompactMoney implements PipeTransform {
  transform(value: number | null | undefined): string {
    return value == null ? '' : compactDollars.format(value);
  }
}
