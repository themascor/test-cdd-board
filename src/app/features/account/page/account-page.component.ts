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

import { SkeletonComponent } from '@shared/components/data-state/components/skeleton/skeleton.component';

import { SLOT_HEIGHTS_PX } from './account-page.constants';

/**
 * The Account page's frame (AD-05): the account header, and one slot per section, as tall as
 * its content and at least its design height (AD-32), that the section's own Ticket fills,
 * changing nothing else in this template. Every section is marked for the overlap check (AD-36).
 * Account Details, Communication and the Policies table sit in `@defer` blocks. The page only
 * lays out its sections: each reads the account store the Account routes provide.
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
    SkeletonComponent,
  ],
  templateUrl: './account-page.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountPage {
  protected readonly heights = SLOT_HEIGHTS_PX;
}
