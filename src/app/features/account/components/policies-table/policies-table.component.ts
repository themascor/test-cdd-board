import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { DataStateComponent } from '../../../../core/components/data-state/data-state.component';
import { IconComponent } from '../../../../shared/components/icon/icon.component';
import { ListToolbar } from '../../../../shared/components/list-toolbar/list-toolbar.component';
import { LossRatioPill } from '../../../../shared/components/loss-ratio-pill/loss-ratio-pill.component';
import { SelectComponent } from '../../../../shared/components/select/select.component';
import type { SelectOption } from '../../../../shared/components/select/select.model';
import { StatusDot } from '../../../../shared/components/status-dot/status-dot.component';
import { Money } from '../../../../shared/pipes/money/money';
import { ShortDate } from '../../../../shared/pipes/short-date/short-date';
import type { PolicyGrouping, PolicyStatusFilter } from '../../models/policy-row.model';
import { PoliciesTableStore } from '../../state/policies-table.store';
import {
  ACTIONS_WIDTH_CLASS,
  COLUMN_COUNT,
  COLUMNS,
  GROUP_OPTIONS,
  NO_LABELS,
  STATUS_CHOICES,
  TABLE_AREA_HEIGHT_PX,
  TOTAL_LABEL_SPAN,
  labelsOf,
} from './policies-table.constants';
import { toGroupViews } from './policies-table.view';

/**
 * The Account page's Policies section: a toolbar over a table of the account's policies, with
 * the TOTAL row at its foot (AC-ACCT-19 to AC-ACCT-22). Search, the status filter and grouping go
 * to the store. The table's header stays in view while the rows scroll, and the whole table
 * scrolls sideways inside its card where the card is narrower (AC-UI-05).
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
    Money,
    SelectComponent,
    ShortDate,
    StatusDot,
    TranslatePipe,
  ],
  providers: [PoliciesTableStore],
  templateUrl: './policies-table.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PoliciesTable {
  protected readonly store = inject(PoliciesTableStore);

  protected readonly columns = COLUMNS;
  protected readonly actionsWidthClass = ACTIONS_WIDTH_CLASS;
  protected readonly columnCount = COLUMN_COUNT;
  protected readonly totalLabelSpan = TOTAL_LABEL_SPAN;
  protected readonly groupOptions = GROUP_OPTIONS;
  protected readonly tableAreaHeight = TABLE_AREA_HEIGHT_PX;

  /** The Status select's labels by translation key, which follow the active language. */
  private readonly labels = toSignal(labelsOf(inject(TranslateService)), {
    initialValue: NO_LABELS,
  });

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

  protected onGroupChosen(id: string): void {
    const grouping: PolicyGrouping | undefined = GROUP_OPTIONS.find(
      (option) => option.id === id,
    )?.id;
    if (grouping) this.store.setGrouping(grouping);
  }
}
