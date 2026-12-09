import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { AccountStore } from '../../state/account.store';
import { AccountDetails } from '../account-details/account-details.component';
import { AccountHeader } from '../account-header/account-header.component';
import { AccountStatus } from '../account-status/account-status.component';
import { Communication } from '../communication/communication.component';
import { Compliance } from '../compliance/compliance.component';
import { NeedsAttention } from '../needs-attention/needs-attention.component';
import { PerformanceMetrics } from '../performance-metrics/performance-metrics.component';
import { PoliciesTable } from '../policies-table/policies-table.component';
import { PolicyCards } from '../policy-cards/policy-cards.component';
import { SLOT_HEIGHTS_PX } from './account-page.constants';

/**
 * The Account page's frame (AD-05): the account header, and one fixed-size slot per section
 * that the section's own Ticket fills, changing nothing else in this template. Account Details,
 * Communication and the Policies table sit in `@defer` blocks (AC-PERF-01). The page provides
 * the account store (AD-06) its sections read.
 */
@Component({
  selector: 'app-account-page',
  imports: [
    AccountDetails,
    AccountHeader,
    AccountStatus,
    Communication,
    Compliance,
    NeedsAttention,
    PerformanceMetrics,
    PoliciesTable,
    PolicyCards,
  ],
  templateUrl: './account-page.component.html',
  providers: [AccountStore],
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountPage {
  protected readonly store = inject(AccountStore);
  protected readonly heights = SLOT_HEIGHTS_PX;
}
