import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { DecimalPipe } from '@angular/common';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { RoleStore } from '@core/auth/role.store';
import { DataStateComponent } from '@shared/components/data-state/data-state.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import { ListToolbar } from '@shared/components/list-toolbar/list-toolbar.component';
import { LossRatioPill } from '@shared/components/loss-ratio-pill/loss-ratio-pill.component';
import { MenuComponent } from '@shared/components/menu/menu.component';
import type { SelectOption } from '@shared/components/select/models/select.model';
import { SelectComponent } from '@shared/components/select/select.component';
import { StatusDot } from '@shared/components/status-dot/status-dot.component';
import { Money } from '@shared/pipes/money/money';
import { ShortDate } from '@shared/pipes/short-date/short-date';

import type { PolicyGrouping, PolicyStatusFilter } from './models/policy-row.model';
import {
  ACTIONS_BUTTON_CLASS,
  ACTIONS_WIDTH_CLASS,
  COLUMN_COUNT,
  COLUMNS,
  GROUP_OPTIONS,
  NO_LABELS,
  OFFLINE_DISABLED_IDS,
  ROW_ITEMS,
  STATUS_CHOICES,
  TABLE_AREA_HEIGHT_PX,
  TOTAL_LABEL_SPAN,
} from './policies-table.constants';
import { labelsOf, toGroupViews } from './policies-table.utils';
import { PoliciesTableStore } from './state/policies-table.store';

/**
 * The Account page's Policies section: a toolbar over a table of the account's policies, with
 * the TOTAL row at its foot. Search, the status filter and grouping go
 * to the store. The table's header stays in view while the rows scroll, and the whole table
 * scrolls sideways inside its card where the card is narrower. An underwriter also
 * has "+ New" and each row's menu with "Edit", which open the policy dialog by route.
 */
@Component({
  selector: 'app-policies-table',
  imports: [
    DataStateComponent,
    DecimalPipe,
    FormsModule,
    IconComponent,
    ListToolbar,
    LossRatioPill,
    MenuComponent,
    Money,
    SelectComponent,
    ShortDate,
    StatusDot,
    TranslatePipe,
  ],
  templateUrl: './policies-table.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PoliciesTable {
  protected readonly store = inject(PoliciesTableStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly role = inject(RoleStore).role;

  protected readonly columns = COLUMNS;
  protected readonly actionsWidthClass = ACTIONS_WIDTH_CLASS;
  protected readonly columnCount = COLUMN_COUNT;
  protected readonly totalLabelSpan = TOTAL_LABEL_SPAN;
  protected readonly groupOptions = GROUP_OPTIONS;
  protected readonly tableAreaHeight = TABLE_AREA_HEIGHT_PX;
  protected readonly rowItems = ROW_ITEMS;
  protected readonly offlineDisabledIds = OFFLINE_DISABLED_IDS;
  protected readonly actionsButtonClass = ACTIONS_BUTTON_CLASS;

  /** The Status select's labels by translation key, which follow the active language. */
  private readonly labels = toSignal(labelsOf(inject(TranslateService)), {
    initialValue: NO_LABELS,
  });

  /** Only an underwriter sees "+ New" and the row menu's "Edit" (DEC-09). */
  protected readonly canEdit = computed(() => this.role() === 'underwriter');

  protected readonly statusOptions = computed<readonly SelectOption<PolicyStatusFilter | null>[]>(
    () => {
      const labels = this.labels();
      return STATUS_CHOICES.map((choice) => ({
        value: choice.value,
        label: labels[choice.labelKey] ?? '',
      }));
    },
  );

  protected readonly groups = computed(() => toGroupViews(this.store.groups()));

  /** Until the first response has arrived there are no rows to keep on screen: a skeleton shows. */
  protected readonly firstLoad = computed(() => this.store.loading() && !this.store.hasLoaded());

  /** There is nothing to list: the first response came and no policy matches. */
  protected readonly isEmpty = computed(
    () => this.store.hasLoaded() && this.store.rows().length === 0,
  );

  /** Opens the dialog for a new policy over the Account page (DEC-10). */
  protected openNew(): void {
    void this.router.navigate(['policies', 'new'], { relativeTo: this.route });
  }

  /** The row menu has one item, "Edit": opens the dialog for that policy. */
  protected onRowAction(policyId: number): void {
    void this.router.navigate(['policies', policyId, 'edit'], { relativeTo: this.route });
  }

  protected onGroupChosen(id: string): void {
    const grouping: PolicyGrouping | undefined = GROUP_OPTIONS.find(
      (option) => option.id === id,
    )?.id;
    if (grouping) this.store.setGrouping(grouping);
  }
}
