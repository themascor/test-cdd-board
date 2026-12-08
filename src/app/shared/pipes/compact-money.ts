import { Pipe, PipeTransform } from '@angular/core';

/** Formats dollars compactly, as the Dashboard shows money: `$2.3M`, `$875K` (DEC-13). */
@Pipe({ name: 'compactMoney' })
export class CompactMoney implements PipeTransform {
  transform(_value: number | null | undefined): string {
    throw new Error('not implemented');
  }
}
