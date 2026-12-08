import { Pipe, PipeTransform } from '@angular/core';

import { COMPACT_DOLLARS } from './compact-money.constants';

/** Formats dollars compactly, as the Dashboard shows money: `$2.3M`, `$875K` (DEC-13). */
@Pipe({ name: 'compactMoney' })
export class CompactMoney implements PipeTransform {
  transform(value: number | null | undefined): string {
    return value == null ? '' : COMPACT_DOLLARS.format(value);
  }
}
