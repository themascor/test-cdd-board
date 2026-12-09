import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { ToastService } from '@shared/components/toast/toast.service';

import { WINNABILITY_ID } from '../data/winnability.constants';
import { AccountStore } from '../state/account.store';
import { ExposureChart } from './components/exposure-chart/exposure-chart.component';
import {
  COMPACT_MONEY,
  DETAILS_PLACEHOLDER_SELECTOR,
  DOTS,
  NOT_AVAILABLE_TOAST_KEY,
  PERCENT,
} from './performance-metrics.constants';

/**
 * The Account page's Performance Metrics section: the Winnability, Loss Ratio and Premium Growth
 * cards and Exposure Distribution (AC-ACCT-05 to AC-ACCT-07).
 */
@Component({
  selector: 'app-performance-metrics',
  imports: [ExposureChart, TranslatePipe],
  templateUrl: './performance-metrics.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PerformanceMetrics {
  private readonly document = inject(DOCUMENT);
  private readonly toasts = inject(ToastService);
  protected readonly account = inject(AccountStore).account;
  protected readonly dots = DOTS;

  /** What the Loss Ratio and Premium Growth cards print, formatted as DEC-13 says. */
  protected readonly figures = computed(() => {
    const { lossRatio, metrics } = this.account();
    return {
      lossRatio: lossRatio === null ? null : PERCENT.transform(lossRatio),
      lossRatioTarget: PERCENT.transform(metrics.lossRatioTarget),
      premiumGrowth: PERCENT.transform(metrics.premiumGrowthPct),
      written: COMPACT_MONEY.transform(metrics.writtenPremium),
      premiumTarget: COMPACT_MONEY.transform(metrics.premiumTarget),
    };
  });

  private panelObserver: MutationObserver | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.panelObserver?.disconnect());
  }

  /**
   * Scrolls to the Winnability panel and focuses it (AC-ACCT-05, AD-16). Account Details loads when
   * it nears the viewport (AC-PERF-01), so before it has rendered, its placeholder is brought into
   * view and the panel gets the focus once it appears.
   */
  protected showWinnabilityPanel(): void {
    this.panelObserver?.disconnect();
    const panel = this.document.getElementById(WINNABILITY_ID);
    if (panel) {
      this.reveal(panel);
      return;
    }
    this.document.querySelector(DETAILS_PLACEHOLDER_SELECTOR)?.scrollIntoView();
    this.panelObserver = new MutationObserver(() => {
      const rendered = this.document.getElementById(WINNABILITY_ID);
      if (rendered) {
        this.panelObserver?.disconnect();
        this.reveal(rendered);
      }
    });
    this.panelObserver.observe(this.document.body, { childList: true, subtree: true });
  }

  /** Tells the person that a link goes nowhere in this demo (DEC-05). */
  protected notAvailable(): void {
    this.toasts.show(NOT_AVAILABLE_TOAST_KEY, 'info');
  }

  private reveal(panel: HTMLElement): void {
    panel.scrollIntoView({ block: 'start' });
    panel.focus({ preventScroll: true });
  }
}
