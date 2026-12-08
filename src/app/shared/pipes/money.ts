import { Pipe, PipeTransform } from '@angular/core';

/** Formats whole dollars with thousands separators, and cents only when not whole: `$64,829.83` (DEC-13). */
@Pipe({ name: 'money' })
export class Money implements PipeTransform {
  transform(_value: number | null | undefined): string {
    throw new Error('not implemented');
  }
}
