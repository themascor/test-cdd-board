import { Pipe, PipeTransform } from '@angular/core';

/** Formats an ISO date as `MM/DD/YYYY`, the Dashboard's date format (DEC-13). */
@Pipe({ name: 'paddedDate' })
export class PaddedDate implements PipeTransform {
  transform(_value: string | null | undefined): string {
    throw new Error('not implemented');
  }
}
