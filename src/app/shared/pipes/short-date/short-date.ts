import { Pipe, PipeTransform } from '@angular/core';

import { isoDateParts } from '../iso-date/iso-date';

/** Formats an ISO date as `M/D/YYYY`, the Account page's date format (DEC-13). */
@Pipe({ name: 'shortDate' })
export class ShortDate implements PipeTransform {
  transform(value: string | null | undefined): string {
    const parts = isoDateParts(value);
    return parts ? `${parts.month}/${parts.day}/${parts.year}` : '';
  }
}
