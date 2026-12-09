import { Dialog, DialogConfig, type DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { RoleStore } from '@core/auth/role.store';
import { DataStateComponent } from '@shared/components/data-state/data-state.component';
import { ListToolbar } from '@shared/components/list-toolbar/list-toolbar.component';
import type { ToolbarSortChoice } from '@shared/components/list-toolbar/models/list-toolbar.model';
import type { SelectOption } from '@shared/components/select/models/select.model';
import { SelectComponent } from '@shared/components/select/select.component';

import { DeleteAccountDialog } from './components/delete-account-dialog/delete-account-dialog.component';
import { DELETE_ACCOUNT_DIALOG_OPTIONS } from './components/delete-account-dialog/delete-account-dialog.constants';
import type {
  DeleteAccountDialogData,
  DeleteAccountDialogResult,
} from './components/delete-account-dialog/models/delete-account-dialog.model';
import { MyAccountsTable } from './components/my-accounts-table/my-accounts-table.component';
import { Paginator } from './components/paginator/paginator.component';
import {
  ACCOUNT_SORT_FIELDS,
  GROUP_BYS,
  type FilterChoice,
  type MyAccountRow,
} from './models/my-accounts.model';
import {
  APPETITE_CHOICES,
  GROUP_OPTIONS,
  NO_LABELS,
  SORT_OPTIONS,
  STATUS_CHOICES,
  TABLE_AREA_HEIGHT_PX,
  labelsOf,
} from './my-accounts.constants';
import { MyAccountsStore } from './state/my-accounts.store';

/**
 * The Dashboard's My accounts card: a toolbar over the first page of accounts in a table
 * (AC-DASH-10). Search, filters, sort and page go to the store, which refetches (AC-DASH-12 to
 * 14, AC-DASH-16); the Group menu groups the rows the store holds (AC-DASH-15). A paginator sits
 * below the table (AC-DASH-16), and a message with "Clear filters" shows when no account
 * matches (AC-DASH-20). An underwriter has "+ New" and can delete a row, after the delete dialog
 * confirms it (AC-MANAGE-01, AC-MANAGE-12).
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
  templateUrl: './my-accounts.component.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyAccounts {
  protected readonly store = inject(MyAccountsStore);
  private readonly router = inject(Router);
  private readonly dialog = inject(Dialog);
  private readonly role = inject(RoleStore).role;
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

  /**
   * No account matches: the first response is in, it is not a failure, and it holds no rows; a
   * page that a delete has just emptied is not that (AC-MANAGE-13).
   */
  protected readonly noMatch = computed(
    () =>
      this.store.hasLoaded() &&
      !this.store.failed() &&
      this.store.accounts().length === 0 &&
      !this.store.emptiedByDelete(),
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

  constructor() {
    // The Dashboard route keeps the store, so the store follows the address only while this card lives (AD-20).
    this.store.followAddress(inject(DestroyRef));
  }

  /** Only an underwriter can add an account (AC-MANAGE-01). */
  protected readonly canAdd = computed(() => this.role() === 'underwriter');

  /** "+ New" opens the account dialog over My accounts, which keeps its query params (AC-MANAGE-01). */
  protected addAccount(): void {
    void this.router.navigate(['/dashboard', 'accounts', 'new'], {
      queryParamsHandling: 'preserve',
    });
  }

  /**
   * Asks whether to delete an account, in a dialog with no route; a confirmed delete goes to the
   * store, which takes the row off at once (AC-MANAGE-12, AC-MANAGE-13).
   */
  protected confirmDelete(row: MyAccountRow): void {
    const ref = this.dialog.open(
      DeleteAccountDialog,
      Object.assign(
        new DialogConfig<
          DeleteAccountDialogData,
          DialogRef<DeleteAccountDialogResult, DeleteAccountDialog>
        >(),
        DELETE_ACCOUNT_DIALOG_OPTIONS,
        {
          data: { accountName: row.name },
          // The menu item that opened the dialog is gone: the focus goes back to the row's actions button.
          restoreFocus: `[data-account-actions="${String(row.id)}"] button`,
        },
      ),
    );
    ref.closed.subscribe((confirmed) => {
      if (confirmed) this.store.deleteAccount(row.id);
    });
  }

  private options<T>(choices: readonly FilterChoice<T>[]): readonly SelectOption<T>[] {
    const labels = this.labels();
    return choices.map((choice) => ({ value: choice.value, label: labels[choice.labelKey] ?? '' }));
  }
}
