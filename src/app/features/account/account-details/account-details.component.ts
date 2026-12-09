import { ListKeyManager } from '@angular/cdk/a11y';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
  viewChildren,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@ngx-translate/core';

import { ToastService } from '@shared/components/toast/toast.service';

import { WINNABILITY_ID } from '../data/winnability.constants';
import { DETAILS_NAV, NOT_AVAILABLE_TOAST_KEY } from './account-details.constants';
import { buildDetailsNav } from './account-details.utils';
import { Recommendations } from './components/recommendations/recommendations.component';
import { WinnabilityFactors } from './components/winnability-factors/winnability-factors.component';
import { WinnabilitySummary } from './components/winnability-summary/winnability-summary.component';
import type { DetailsTab } from './models/details-nav.model';
import { WinnabilityStore } from './state/winnability.store';

/**
 * Account Details: the heading, the side navigation as a vertical `tablist` (AC-ACCT-11,
 * AC-A11Y-07) and the one panel, Winnability, which fills it with its summary, factors and
 * recommendations. Provides the winnability store the panel's sections read (AD-06).
 */
@Component({
  selector: 'app-account-details',
  imports: [Recommendations, TranslatePipe, WinnabilityFactors, WinnabilitySummary],
  templateUrl: './account-details.component.html',
  providers: [WinnabilityStore],
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountDetails {
  private readonly toasts = inject(ToastService);

  protected readonly nav = buildDetailsNav(DETAILS_NAV);
  protected readonly winnabilityId = WINNABILITY_ID;
  protected readonly panelId = WINNABILITY_ID;

  /** The tab in the Tab order: the one the keys, or the last click, are on (roving `tabindex`). */
  protected readonly activeId = signal(WINNABILITY_ID);

  private readonly tabElements = viewChildren<ElementRef<HTMLElement>>('tab');
  // The arrows, Home and End move focus only: choosing a tab is Enter, Space or a click.
  protected readonly keys = new ListKeyManager<DetailsTab>([...this.nav.tabs])
    .withVerticalOrientation()
    .withHomeAndEnd()
    .withWrap();

  constructor() {
    this.keys.updateActiveItem(this.nav.tabs.findIndex((entry) => entry.id === WINNABILITY_ID));
    this.keys.change.pipe(takeUntilDestroyed()).subscribe((index) => {
      const entry = this.nav.tabs[index];
      if (entry) {
        this.activeId.set(entry.id);
        this.tabElements()[index]?.nativeElement.focus();
      }
    });
  }

  /** The tab took focus by a click or a script: it is now the one in the Tab order. */
  protected onFocus(entry: DetailsTab): void {
    this.activeId.set(entry.id);
    this.keys.updateActiveItem(entry);
  }

  /** Winnability is the only entry with a panel (DEC-21); the others say they aren't available. */
  protected choose(entry: DetailsTab): void {
    if (entry.id !== WINNABILITY_ID) {
      this.toasts.show(NOT_AVAILABLE_TOAST_KEY, 'info');
    }
  }
}
