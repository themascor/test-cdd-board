import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Increasing and Decreasing Winnability: the factors from `GET /winnability/:accountId`, numbered,
 * each with a bar proportional to its impact and a signed label (AC-ACCT-13).
 */
@Component({
  selector: 'app-winnability-factors',
  template: '',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WinnabilityFactors {}
