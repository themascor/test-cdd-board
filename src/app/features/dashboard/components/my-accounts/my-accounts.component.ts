import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import type { Observable } from 'rxjs';

import { DataStateComponent } from '../../../../core/components/data-state/data-state.component';
import { ListToolbar } from '../../../../shared/components/list-toolbar/list-toolbar.component';
import type { ToolbarSortChoice } from '../../../../shared/components/list-toolbar/list-toolbar.model';
import { SelectComponent } from '../../../../shared/components/select/select.component';
import type { SelectOption } from '../../../../shared/components/select/select.model';
import { ACCOUNT_SORT_FIELDS, type FilterChoice } from '../../models/my-accounts.model';
import { MyAccountsStore } from '../../state/my-accounts.store';
import { MyAccountsTable } from '../my-accounts-table/my-accounts-table.component';
import {
  APPETITE_CHOICES,
  FILTER_LABEL_KEYS,
  GROUP_OPTIONS,
  SORT_OPTIONS,
  STATUS_CHOICES,
  TABLE_AREA_HEIGHT_PX,
} from './my-accounts.constants';

const NO_LABELS: Readonly<Record<string, string>> = {};

/** The filter selects' labels by translation key, which follow the active language. */
function labelsOf(translate: TranslateService): Observable<Readonly<Record<string, string>>> {
  // `stream` is typed loosely: given several keys it emits an object of translations by key.
  return translate.stream([...FILTER_LABEL_KEYS]) as Observable<Readonly<Record<string, string>>>;
}

/**
 * The Dashboard's My accounts card: a toolbar over the first page of accounts in a table
 * (AC-DASH-10). Search, filters and sort go to the store, which refetches (AC-DASH-12 to 14).
 */
@Component({
  selector: 'app-my-accounts',
  imports: [
    DataStateComponent,
    FormsModule,
    ListToolbar,
    MyAccountsTable,
    SelectComponent,
    TranslatePipe,
  ],
  providers: [MyAccountsStore],
  templateUrl: './my-accounts.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyAccounts {
  protected readonly store = inject(MyAccountsStore);
  protected readonly tableAreaHeight = TABLE_AREA_HEIGHT_PX;
  protected readonly sortOptions = SORT_OPTIONS;
  protected readonly groupOptions = GROUP_OPTIONS;

  /** The filter selects' labels by translation key, which follow the active language. */
  private readonly labels = toSignal(labelsOf(inject(TranslateService)), {
    initialValue: NO_LABELS,
  });

  protected readonly statusOptions = computed(() => this.options(STATUS_CHOICES));
  protected readonly appetiteOptions = computed(() => this.options(APPETITE_CHOICES));

  /** The first load has no rows to keep on screen, so it shows the skeleton. */
  protected readonly firstLoad = computed(
    () => this.store.loading() && this.store.accounts().length === 0,
  );

  protected onSort(choice: ToolbarSortChoice): void {
    // The Sort menu's ids are the fields the toolbar was given: the API's sortable fields.
    const field = ACCOUNT_SORT_FIELDS.find((candidate) => candidate === choice.field);
    if (field) this.store.setSort(field, choice.order);
  }

  private options<T>(choices: readonly FilterChoice<T>[]): readonly SelectOption<T>[] {
    const labels = this.labels();
    return choices.map((choice) => ({ value: choice.value, label: labels[choice.labelKey] ?? '' }));
  }
}
