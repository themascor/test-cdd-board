import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * The Exposure Distribution card: the three lines with the largest share of the account's total
 * policy premium, computed in the client from the account store's policies (AC-ACCT-07, DEC-22).
 */
@Component({
  selector: 'app-exposure-chart',
  template: '',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExposureChart {}
