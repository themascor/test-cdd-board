import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * The Winnability panel's title and its three cards: Overall Score, Historical trend and Position
 * (AC-ACCT-12). Reads the winnability store Account Details provides.
 */
@Component({
  selector: 'app-winnability-summary',
  template: '',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WinnabilitySummary {}
