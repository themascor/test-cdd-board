import { Pipe, PipeTransform } from '@angular/core';

import { isoDateParts } from '../iso-date/iso-date';

/** Formats an ISO date as `MM/DD/YYYY`, the Dashboard's date format (DEC-13). */
@Pipe({ name: 'paddedDate' })
export class PaddedDate implements PipeTransform {
  transform(value: string | null | undefined): string {
    const parts = isoDateParts(value);
    if (!parts) {
      return '';
    }
    const month = parts.month.padStart(2, '0');
    const day = parts.day.padStart(2, '0');
    return `${month}/${day}/${parts.year}`;
  }
}
