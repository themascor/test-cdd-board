import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { DataStateComponent } from '../../../core/components/data-state/data-state.component';
import { ListToolbar } from '../../../shared/components/list-toolbar/list-toolbar.component';
import type { ToolbarSortChoice } from '../../../shared/components/list-toolbar/list-toolbar.model';
import { ToastService } from '../../../shared/components/toast/toast.service';
import { SelectComponent } from '../../../shared/components/select/select.component';
import type { SelectOption } from '../../../shared/components/select/select.model';
import { ACCOUNT_SORT_FIELDS, GROUP_BYS, type FilterChoice } from './models/my-accounts.model';
import { MyAccountsStore } from '../state/my-accounts.store';
import { Paginator } from '../components/paginator/paginator.component';
import { MyAccountsTable } from './components/my-accounts-table/my-accounts-table.component';
import {
  APPETITE_CHOICES,
  GROUP_OPTIONS,
  NOT_AVAILABLE_TOAST_KEY,
  NO_LABELS,
  SORT_OPTIONS,
  STATUS_CHOICES,
  TABLE_AREA_HEIGHT_PX,
  labelsOf,
} from './my-accounts.constants';

/**
 * The Dashboard's My accounts card: a toolbar over the first page of accounts in a table
 * (AC-DASH-10). Search, filters, sort and page go to the store, which refetches (AC-DASH-12 to
 * 14, AC-DASH-16); the Group menu groups the rows the store holds (AC-DASH-15). A paginator sits
 * below the table (AC-DASH-16), and a message with "Clear filters" shows when no account
 * matches (AC-DASH-20).
 */
@Component({
  selector: 'app-my-accounts',
  imports: [
    DataStateComponent,
    FormsModule,
    ListToolbar,
    MyAccountsTable,
    Paginator,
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
  private readonly toasts = inject(ToastService);
  protected readonly tableAreaHeight = TABLE_AREA_HEIGHT_PX;
  protected readonly sortOptions = SORT_OPTIONS;
  protected readonly groupOptions = GROUP_OPTIONS;

  /** The filter selects' labels by translation key, which follow the active language. */
  private readonly labels = toSignal(labelsOf(inject(TranslateService)), {
    initialValue: NO_LABELS,
  });

  protected readonly statusOptions = computed(() => this.options(STATUS_CHOICES));
  protected readonly appetiteOptions = computed(() => this.options(APPETITE_CHOICES));

  /** Until the first response has arrived there are no rows to keep on screen: a skeleton shows. */
  protected readonly firstLoad = computed(() => this.store.loading() && !this.store.hasLoaded());

  /** No account matches: the first response is in, it is not a failure, and it holds no rows. */
  protected readonly noMatch = computed(
    () => this.store.hasLoaded() && !this.store.failed() && this.store.accounts().length === 0,
  );

  protected onSort(choice: ToolbarSortChoice): void {
    // The Sort menu's ids are the fields the toolbar was given: the API's sortable fields.
    const field = ACCOUNT_SORT_FIELDS.find((candidate) => candidate === choice.field);
    if (field) this.store.setSort(field, choice.order);
  }

  protected onGroup(id: string): void {
    // The Group menu's ids are the groupings the toolbar was given.
    const group = GROUP_BYS.find((candidate) => candidate === id);
    if (group) this.store.setGroup(group);
  }

  /** "+ New" has no screen in this demo (AC-DASH-19, DEC-05). */
  protected notAvailable(): void {
    this.toasts.show(NOT_AVAILABLE_TOAST_KEY, 'info');
  }

  private options<T>(choices: readonly FilterChoice<T>[]): readonly SelectOption<T>[] {
    const labels = this.labels();
    return choices.map((choice) => ({ value: choice.value, label: labels[choice.labelKey] ?? '' }));
  }
}
