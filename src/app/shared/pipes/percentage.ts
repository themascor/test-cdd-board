import { Pipe, PipeTransform } from '@angular/core';

const oneDecimal = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

/** Formats a percentage value (`32` is 32%) with at most one decimal: `32%`, `5.7%` (DEC-13). */
@Pipe({ name: 'percentage' })
export class Percentage implements PipeTransform {
  transform(value: number | null | undefined): string {
    if (value == null) {
      return '';
    }
    // Round the magnitude, so a half goes away from zero for negative values too.
    const rounded = (Math.sign(value) * Math.round(Math.abs(value) * 10)) / 10;
    // `+ 0` turns a rounded -0 into 0.
    return `${oneDecimal.format(rounded + 0)}%`;
  }
}
