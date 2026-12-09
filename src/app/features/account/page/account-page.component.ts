import { ChangeDetectionStrategy, Component } from '@angular/core';

import { AccountDetails } from '@features/account/account-details/account-details.component';
import { AccountHeader } from '@features/account/account-header/account-header.component';
import { AccountStatus } from '@features/account/account-status/account-status.component';
import { Communication } from '@features/account/communication/communication.component';
import { Compliance } from '@features/account/compliance/compliance.component';
import { NeedsAttention } from '@features/account/needs-attention/needs-attention.component';
import { PerformanceMetrics } from '@features/account/performance-metrics/performance-metrics.component';
import { PoliciesTable } from '@features/account/policies-table/policies-table.component';
import { PolicyCards } from '@features/account/policy-cards/policy-cards.component';

import { SLOT_HEIGHTS_PX } from './account-page.constants';

/**
 * The Account page's frame (AD-05): the account header, and one fixed-size slot per section
 * that the section's own Ticket fills, changing nothing else in this template. Account Details,
 * Communication and the Policies table sit in `@defer` blocks (AC-PERF-01). The page only lays
 * out its sections (AC-ARCH-09): each reads the account store the Account routes provide.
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
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountPage {
  protected readonly heights = SLOT_HEIGHTS_PX;
}
