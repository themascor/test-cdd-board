import { Pipe, PipeTransform } from '@angular/core';

/** Formats a percentage value (`32` is 32%) with at most one decimal: `32%`, `5.7%` (DEC-13). */
@Pipe({ name: 'percentage' })
export class Percentage implements PipeTransform {
  transform(_value: number | null | undefined): string {
    throw new Error('not implemented');
  }
}
