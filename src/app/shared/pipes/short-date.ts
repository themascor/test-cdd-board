import { Pipe, PipeTransform } from '@angular/core';

/** Formats an ISO date as `M/D/YYYY`, the Account page's date format (DEC-13). */
@Pipe({ name: 'shortDate' })
export class ShortDate implements PipeTransform {
  transform(_value: string | null | undefined): string {
    throw new Error('not implemented');
  }
}
