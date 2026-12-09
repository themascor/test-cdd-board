import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * The Account page's Performance Metrics section: the Winnability, Loss Ratio and Premium Growth
 * cards and Exposure Distribution (AC-ACCT-05 to AC-ACCT-07).
 */
@Component({
  selector: 'app-performance-metrics',
  template: '',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PerformanceMetrics {}
